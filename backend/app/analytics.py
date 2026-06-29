from fastapi import APIRouter, Depends, HTTPException, status
from typing import Dict, Any, List, Optional
from datetime import datetime, timedelta
import logging

from app.db import IS_MOCK_MODE, get_issues_db, get_repairs_db
from app.auth.dependencies import require_role
from app.services.assignment_service import get_repair_teams

logger = logging.getLogger("uvicorn")
router = APIRouter(prefix="/api/analytics", tags=["Analytics"])

def parse_iso(ts_str: Optional[str]) -> Optional[datetime]:
    if not ts_str:
        return None
    try:
        ts_str = ts_str.replace("Z", "")
        if "." in ts_str:
            return datetime.fromisoformat(ts_str.split(".")[0])
        return datetime.fromisoformat(ts_str)
    except Exception:
        return None

def get_issues_list() -> List[Dict[str, Any]]:
    db = get_issues_db()
    all_issues = []
    if IS_MOCK_MODE:
        all_issues = db.get_all_issues()
    else:
        try:
            docs = db.collection("issues").stream()
            for doc in docs:
                issue = doc.to_dict()
                if "reportedAt" in issue and not isinstance(issue["reportedAt"], str):
                    issue["reportedAt"] = issue["reportedAt"].isoformat()
                all_issues.append(issue)
        except Exception as e:
            logger.error(f"Error fetching issues from Firestore: {e}")
    return all_issues

def get_repairs_list() -> List[Dict[str, Any]]:
    db = get_repairs_db()
    all_repairs = []
    if IS_MOCK_MODE:
        all_repairs = db.get_all_repairs()
    else:
        try:
            docs = db.collection("repairs").stream()
            for doc in docs:
                repair = doc.to_dict()
                if "assignedAt" in repair and not isinstance(repair["assignedAt"], str):
                    repair["assignedAt"] = repair["assignedAt"].isoformat()
                if "completedAt" in repair and repair["completedAt"] and not isinstance(repair["completedAt"], str):
                    repair["completedAt"] = repair["completedAt"].isoformat()
                all_repairs.append(repair)
        except Exception as e:
            logger.error(f"Error fetching repairs from Firestore: {e}")
    return all_repairs


@router.get("/overview", response_model=Dict[str, Any])
async def get_overview(
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Returns aggregated system KPIs for the authority dashboard cards.
    """
    issues = get_issues_list()
    repairs = get_repairs_list()
    teams = get_repair_teams()

    total_issues = len(issues)
    open_issues = sum(1 for i in issues if i.get("status") in ["reported", "assigned", "in_progress"])
    in_progress = sum(1 for i in issues if i.get("repairStatus") == "in_progress")
    resolved = sum(1 for i in issues if i.get("status") == "resolved" or i.get("repairStatus") == "completed")
    critical = sum(1 for i in issues if i.get("severity") == "critical")

    # Average Resolution Time calculation
    durations = []
    completed_repairs_count = 0
    verified_repairs_count = 0

    for r in repairs:
        if r.get("status") == "completed":
            completed_repairs_count += 1
            if r.get("verificationResult"):
                verified_repairs_count += 1

            start_dt = parse_iso(r.get("assignedAt"))
            end_dt = parse_iso(r.get("completedAt"))
            if start_dt and end_dt:
                diff = (end_dt - start_dt).total_seconds() / 3600.0  # in hours
                durations.append(diff)

    avg_res_time = round(sum(durations) / len(durations), 2) if durations else None

    # Verification Rate: percentage of completed repairs verified by AI
    verification_rate = (
        round(verified_repairs_count / completed_repairs_count, 2)
        if completed_repairs_count > 0
        else 0.0
    )

    # Repair completion rate: completed repairs / total assigned repairs
    assigned_repairs_count = len(repairs)
    completion_rate = (
        round(completed_repairs_count / assigned_repairs_count, 2)
        if assigned_repairs_count > 0
        else 0.0
    )

    return {
        "totalIssues": total_issues,
        "openIssues": open_issues,
        "inProgressIssues": in_progress,
        "resolvedIssues": resolved,
        "criticalIssues": critical,
        "averageResolutionTime": avg_res_time,
        "verificationRate": verification_rate,
        "repairCompletionRate": completion_rate,
        "activeRepairTeams": len(teams)
    }


@router.get("/issues", response_model=Dict[str, Any])
async def get_issues_analytics(
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Returns categories, severities, creation trend, and tables data for issues.
    """
    issues = get_issues_list()

    # Category split
    categories = ["pothole", "garbage", "water_leakage", "streetlight_failure", "damaged_road", "fallen_tree", "public_hazard"]
    by_category = {cat: 0 for cat in categories}
    for i in issues:
        cat = i.get("category")
        if cat in by_category:
            by_category[cat] += 1

    # Severity split
    severities = ["low", "medium", "high", "critical"]
    by_severity = {sev: 0 for sev in severities}
    for i in issues:
        sev = i.get("severity")
        if sev in by_severity:
            by_severity[sev] += 1

    # Issue creation trend (last 14 days)
    now = datetime.utcnow()
    trend_dict = {}
    for offset in range(14):
        day = (now - timedelta(days=offset)).strftime("%Y-%m-%d")
        trend_dict[day] = 0

    for i in issues:
        dt = parse_iso(i.get("reportedAt"))
        if dt:
            day_str = dt.strftime("%Y-%m-%d")
            if day_str in trend_dict:
                trend_dict[day_str] += 1

    creation_trend = [{"date": k, "count": v} for k, v in sorted(trend_dict.items())]

    # Recent Issues Table data
    recent_issues = []
    # Sort descending by reportedAt
    sorted_issues = sorted(issues, key=lambda x: x.get("reportedAt") or "", reverse=True)
    for i in sorted_issues[:15]:
        recent_issues.append({
            "id": i.get("id"),
            "title": i.get("title"),
            "category": i.get("category"),
            "severity": i.get("severity"),
            "status": i.get("status"),
            "priorityScore": i.get("priorityScore", 0),
            "assignedTeam": i.get("assignedTeamName") or None
        })

    # Critical Issues Table data (severity == critical, not resolved)
    critical_list = []
    critical_issues = [i for i in issues if i.get("severity") == "critical" and i.get("status") != "resolved"]
    # Sort by priority desc
    critical_issues_sorted = sorted(critical_issues, key=lambda x: x.get("priorityScore", 0), reverse=True)
    for i in critical_issues_sorted[:15]:
        dt = parse_iso(i.get("reportedAt"))
        time_pending_hours = 0.0
        if dt:
            time_pending_hours = round((now - dt).total_seconds() / 3600.0, 1)

        critical_list.append({
            "id": i.get("id"),
            "title": i.get("title"),
            "severity": i.get("severity"),
            "priority": i.get("priorityScore", 0),
            "timePending": f"{time_pending_hours}h" if time_pending_hours > 0 else "0h"
        })

    return {
        "byCategory": by_category,
        "bySeverity": by_severity,
        "creationTrend": creation_trend,
        "recentIssues": recent_issues,
        "criticalIssuesList": critical_list
    }


@router.get("/repairs", response_model=Dict[str, Any])
async def get_repairs_analytics(
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Returns resolution trend, verification rate trend, repair teams stats, and activities.
    """
    issues = get_issues_list()
    repairs = get_repairs_list()
    teams = get_repair_teams()

    # Resolution trend (last 14 days)
    now = datetime.utcnow()
    res_trend_dict = {}
    ver_trend_dict = {}
    for offset in range(14):
        day = (now - timedelta(days=offset)).strftime("%Y-%m-%d")
        res_trend_dict[day] = 0
        ver_trend_dict[day] = {"verified": 0, "total": 0}

    for r in repairs:
        if r.get("status") == "completed":
            comp_dt = parse_iso(r.get("completedAt"))
            if comp_dt:
                day_str = comp_dt.strftime("%Y-%m-%d")
                if day_str in res_trend_dict:
                    res_trend_dict[day_str] += 1
                if day_str in ver_trend_dict:
                    ver_trend_dict[day_str]["total"] += 1
                    if r.get("verificationResult"):
                        ver_trend_dict[day_str]["verified"] += 1

    resolution_trend = [{"date": k, "count": v} for k, v in sorted(res_trend_dict.items())]

    verification_trend = []
    for k, v in sorted(ver_trend_dict.items()):
        verification_trend.append({
            "date": k,
            "verifiedCount": v["verified"],
            "totalCount": v["total"]
        })

    # Team performance calculation
    team_performance = []
    for team in teams:
        team_uid = team.get("uid")
        team_name = team.get("displayName") or "Unknown Crew"
        team_repairs = [r for r in repairs if r.get("assignedTeamId") == team_uid]
        completed = [r for r in team_repairs if r.get("status") == "completed"]

        durations = []
        for r in completed:
            start_dt = parse_iso(r.get("assignedAt"))
            end_dt = parse_iso(r.get("completedAt"))
            if start_dt and end_dt:
                durations.append((end_dt - start_dt).total_seconds() / 3600.0)

        avg_time = round(sum(durations) / len(durations), 1) if durations else 0.0

        team_performance.append({
            "teamName": team_name,
            "completedRepairs": len(completed),
            "averageResolutionTimeHours": avg_time,
            "currentWorkload": team.get("currentWorkload", 0)
        })

    # Recent activities (constructed from issue updates)
    recent_activities = []
    for i in issues:
        # Include report event
        rep_dt = parse_iso(i.get("reportedAt"))
        recent_activities.append({
            "timestamp": i.get("reportedAt"),
            "event": "Civic issue reported",
            "user": "Citizen",
            "issue": i.get("title")
        })
        for u in i.get("updates", []):
            recent_activities.append({
                "timestamp": u.get("createdAt") or i.get("reportedAt"),
                "event": u.get("updateText") or f"Status changed to {u.get('status')}",
                "user": u.get("userName") or "Operator",
                "issue": i.get("title")
            })

    # Sort activities by timestamp descending
    recent_activities_sorted = []
    try:
        recent_activities_sorted = sorted(
            recent_activities,
            key=lambda x: x.get("timestamp") or "",
            reverse=True
        )
    except Exception:
        recent_activities_sorted = recent_activities

    return {
        "resolutionTrend": resolution_trend,
        "verificationTrend": verification_trend,
        "repairTeamPerformance": team_performance,
        "recentActivities": recent_activities_sorted[:15]
    }


@router.get("/heatmap", response_model=List[Dict[str, Any]])
async def get_heatmap(
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Returns geolocation weight mapping for heatmaps.
    """
    issues = get_issues_list()
    heatmap_data = []

    severity_weight = {
        "low": 0.25,
        "medium": 0.5,
        "high": 0.75,
        "critical": 1.0
    }

    for i in issues:
        loc = i.get("location") or {}
        lat = loc.get("lat")
        lng = loc.get("lng")
        if lat is not None and lng is not None:
            sev = i.get("severity") or "low"
            weight = severity_weight.get(sev, 0.25)
            # Add bonus weight for higher priority issues
            prio = i.get("priorityScore", 0)
            weight = round(weight * 0.7 + (prio / 100.0) * 0.3, 2)

            heatmap_data.append({
                "lat": lat,
                "lng": lng,
                "weight": weight,
                "title": i.get("title"),
                "category": i.get("category"),
                "severity": i.get("severity"),
                "status": i.get("status"),
                "reportedAt": i.get("reportedAt")
            })

    return heatmap_data
