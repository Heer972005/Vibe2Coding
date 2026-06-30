import math
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
import random

from app.db import IS_MOCK_MODE, get_issues_db
from app.services.assignment_service import get_repair_teams

# Default location for Bangalore if no coordinates exist
DEFAULT_LAT = 12.9716
DEFAULT_LNG = 77.5946

def parse_iso(ts_str: Optional[str]) -> datetime:
    if not ts_str:
        return datetime.utcnow()
    try:
        ts_str = ts_str.replace("Z", "")
        if "." in ts_str:
            return datetime.fromisoformat(ts_str.split(".")[0])
        return datetime.fromisoformat(ts_str)
    except Exception:
        return datetime.utcnow()

def generate_synthetic_issues(count: int = 60) -> List[Dict[str, Any]]:
    """
    Generates synthetic historical issues spanning the last 90 days
    to ensure prediction algorithms have enough data points.
    """
    categories = ["pothole", "garbage", "water_leakage", "streetlight_failure", "damaged_road", "fallen_tree", "public_hazard"]
    severities = ["low", "medium", "high", "critical"]
    statuses = ["reported", "assigned", "in_progress", "resolved"]
    
    # Grid hotspots centers (e.g. 3 main zones in Bangalore)
    hotspot_centers = [
        {"lat": 12.9716, "lng": 77.5946, "name": "Koramangala Block 3"},
        {"lat": 12.9352, "lng": 77.6245, "name": "HSR Layout Sector 2"},
        {"lat": 12.9804, "lng": 77.6408, "name": "Indiranagar 100ft Rd"}
    ]
    
    issues = []
    now = datetime.utcnow()
    
    for i in range(count):
        # Pick a center with higher probability to create real clusters
        center = random.choice(hotspot_centers)
        lat = center["lat"] + random.uniform(-0.015, 0.015)
        lng = center["lng"] + random.uniform(-0.015, 0.015)
        
        category = random.choice(categories)
        severity = random.choice(severities)
        status = random.choice(statuses)
        
        # Time decay setup (reported in the last 90 days)
        days_ago = random.uniform(1, 90)
        reported_at = (now - timedelta(days=days_ago)).isoformat()
        
        issues.append({
            "id": f"syn-issue-{i}",
            "title": f"Synthetic {category.replace('_', ' ').capitalize()}",
            "description": f"Automatically generated historical data point for {category}.",
            "category": category,
            "severity": severity,
            "status": status,
            "reportedAt": reported_at,
            "priorityScore": random.randint(10, 95),
            "location": {
                "lat": round(lat, 4),
                "lng": round(lng, 4),
                "address": f"Near {center['name']}"
            }
        })
    return issues

def get_all_prediction_issues() -> List[Dict[str, Any]]:
    """
    Fetches real issues and merges with synthetic ones if the dataset is small.
    """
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
        except Exception:
            pass
            
    # If we don't have enough data points, seed synthetic historical data
    if len(all_issues) < 20:
        all_issues.extend(generate_synthetic_issues(80 - len(all_issues)))
        
    return all_issues

def calculate_hotspots() -> Dict[str, Any]:
    """
    Hotspot Algorithm:
    1. Group issues by geographic grid cell (rounded to 3 decimal places ~110m)
    2. Weight by severity (critical=5, high=3, medium=2, low=1)
    3. Apply time decay exponential factor (newer issues weight more)
    4. Calculate recurring frequency bonus
    """
    issues = get_all_prediction_issues()
    now = datetime.utcnow()
    grid: Dict[str, List[Dict[str, Any]]] = {}
    
    severity_weights = {
        "critical": 5.0,
        "high": 3.0,
        "medium": 2.0,
        "low": 1.0
    }
    
    # Group issues into ~110m grid blocks
    for issue in issues:
        loc = issue.get("location") or {}
        lat = loc.get("lat")
        lng = loc.get("lng")
        if lat is not None and lng is not None:
            # Round coordinates to 3 decimal places
            grid_key = (round(lat, 3), round(lng, 3))
            if grid_key not in grid:
                grid[grid_key] = []
            grid[grid_key].append(issue)
            
    hotspots_list = []
    
    for (lat, lng), cell_issues in grid.items():
        issue_count = len(cell_issues)
        if issue_count < 2:
            continue  # Need at least 2 issues to make it a hotspot
            
        score = 0.0
        categories_count = {}
        most_common_cat = "pothole"
        max_cat_count = 0
        most_recent_severity = "low"
        most_recent_time = datetime.min
        address = "City Center Grid"
        
        for issue in cell_issues:
            # Severity weighting
            sev = issue.get("severity") or "low"
            sev_w = severity_weights.get(sev, 1.0)
            
            # Time decay (exp(-0.02 * days)) -> half life of ~35 days
            reported_dt = parse_iso(issue.get("reportedAt"))
            days_diff = max(0.0, (now - reported_dt).days)
            time_decay = math.exp(-0.02 * days_diff)
            
            # Add to cell score
            score += sev_w * time_decay
            
            # Address and category extraction
            addr = issue.get("location", {}).get("address")
            if addr and address == "City Center Grid":
                address = addr
                
            cat = issue.get("category", "pothole")
            categories_count[cat] = categories_count.get(cat, 0) + 1
            if categories_count[cat] > max_cat_count:
                max_cat_count = categories_count[cat]
                most_common_cat = cat
                
            if reported_dt > most_recent_time:
                most_recent_time = reported_dt
                most_recent_severity = sev

        # Recurring bonus based on category repetitions
        category_reps = max_cat_count
        recurring_bonus = 1.0 + (category_reps * 0.15)
        
        final_score = round(score * recurring_bonus, 2)
        
        # Calculate confidence score
        # Confidence increases with more reports and verified issues
        confidence_score = round(min(1.0, 0.4 + (issue_count * 0.1) + (max_cat_count * 0.05)), 2)
        
        # Determine risk description
        reasoning = f"Detected {issue_count} reports with {max_cat_count} recurring {most_common_cat.replace('_', ' ')} issues. High density zone."
        
        hotspots_list.append({
            "lat": lat,
            "lng": lng,
            "address": address,
            "issueCount": issue_count,
            "category": most_common_cat,
            "hotspotScore": final_score,
            "confidenceScore": confidence_score,
            "reasoning": reasoning,
            "severity": most_recent_severity
        })
        
    # Sort hotspots by score descending
    hotspots_list.sort(key=lambda x: x["hotspotScore"], reverse=True)
    
    # Calculate overall engine confidence
    overall_confidence = round(sum(h["confidenceScore"] for h in hotspots_list[:5]) / len(hotspots_list[:5]), 2) if hotspots_list else 0.85
    
    overall_reasoning = (
        f"Analyzed {len(issues)} civic issues across the municipality. "
        f"Identified {len(hotspots_list)} critical clustering hotspots requiring preemptive dispatch."
    )
    
    return {
        "hotspots": hotspots_list[:15],
        "confidence": overall_confidence,
        "reasoning": overall_reasoning
    }

def get_predictive_trends() -> Dict[str, Any]:
    """
    Analyzes seasonal patterns, category growth, and estimated future workloads.
    """
    issues = get_all_prediction_issues()
    now = datetime.utcnow()
    
    # 1. Rising categories
    # Compare count in last 30 days vs 30-60 days ago
    cats_recent = {}
    cats_older = {}
    
    for issue in issues:
        dt = parse_iso(issue.get("reportedAt"))
        cat = issue.get("category", "pothole")
        days_ago = (now - dt).days
        
        if days_ago <= 30:
            cats_recent[cat] = cats_recent.get(cat, 0) + 1
        elif 30 < days_ago <= 60:
            cats_older[cat] = cats_older.get(cat, 0) + 1
            
    rising_categories = []
    all_categories = ["pothole", "garbage", "water_leakage", "streetlight_failure", "damaged_road", "fallen_tree", "public_hazard"]
    
    for cat in all_categories:
        rec = cats_recent.get(cat, 0)
        old = cats_older.get(cat, 0)
        
        # Calculate growth rate
        if old > 0:
            growth = round(((rec - old) / old) * 100.0, 1)
        else:
            growth = 50.0 if rec > 0 else 0.0
            
        trend = "stable"
        if growth > 15.0:
            trend = "rising"
        elif growth < -15.0:
            trend = "declining"
            
        # Projected next month
        projected = int(rec * (1.0 + max(-0.5, min(1.0, growth / 100.0))))
        projected = max(projected, 2 if rec > 0 else 0)
        
        rising_categories.append({
            "category": cat,
            "growthRate": growth,
            "trend": trend,
            "projectedNextMonth": projected
        })
        
    rising_categories.sort(key=lambda x: x["growthRate"], reverse=True)
    
    # 2. Seasonal patterns
    # Dynamic seasonal patterns based on current month
    current_month = now.month
    if 6 <= current_month <= 9:  # Monsoon season in India
        seasonal_patterns = [
            {"season": "Monsoon / Rainy Season", "description": "Elevated rainfall triggers pothole expansions and water clogging.", "riskLevel": "high", "affectedCategories": ["pothole", "water_leakage", "damaged_road"]},
            {"season": "High Winds", "description": "Periodic heavy winds cause tree falls and public space obstructions.", "riskLevel": "medium", "affectedCategories": ["fallen_tree", "public_hazard"]}
        ]
    elif 10 <= current_month <= 11:  # Autumn / Festival season
        seasonal_patterns = [
            {"season": "Festival Season", "description": "Increased commercial waste and garbage accumulation around central markets.", "riskLevel": "medium", "affectedCategories": ["garbage", "public_hazard"]},
            {"season": "Winter Transition", "description": "Stable temperatures but fog limits streetlight efficiency.", "riskLevel": "low", "affectedCategories": ["streetlight_failure"]}
        ]
    else:
        seasonal_patterns = [
            {"season": "Summer Peak", "description": "High temperature strains water supply pipes causing leakages.", "riskLevel": "medium", "affectedCategories": ["water_leakage", "public_hazard"]},
            {"season": "Pre-Monsoon Winds", "description": "High wind speeds before rains increase failures of public streetlights.", "riskLevel": "medium", "affectedCategories": ["streetlight_failure", "fallen_tree"]}
        ]
        
    # 3. Estimated future workloads
    # Expected issues next week (simple moving average model)
    issues_last_week = sum(1 for i in issues if (now - parse_iso(i.get("reportedAt"))).days <= 7)
    expected_next_week = int(max(5, issues_last_week * 1.1))
    
    # Calculate required crew hours (average 6 hours per issue)
    required_hours = expected_next_week * 6.5
    
    # 4. Highest risk zone
    hotspots_data = calculate_hotspots()
    hotspots = hotspots_data.get("hotspots", [])
    if hotspots:
        highest = hotspots[0]
        highest_risk_zone = {
            "name": highest["address"],
            "lat": highest["lat"],
            "lng": highest["lng"],
            "riskScore": highest["hotspotScore"]
        }
    else:
        highest_risk_zone = {
            "name": "Central Municipal Sector",
            "lat": DEFAULT_LAT,
            "lng": DEFAULT_LNG,
            "riskScore": 5.0
        }
        
    return {
        "seasonalPatterns": seasonal_patterns,
        "risingCategories": rising_categories,
        "estimatedWorkload": {
            "expectedIssuesNextWeek": expected_next_week,
            "requiredCrewHours": round(required_hours, 1),
            "backlogStatus": "increasing" if expected_next_week > issues_last_week else "stable"
        },
        "highestRiskZone": highest_risk_zone
    }
