import math
import logging
from typing import Dict, Any, List, Tuple, Optional
from app.db import IS_MOCK_MODE, get_db

logger = logging.getLogger("uvicorn")

def calculate_haversine_distance(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """
    Computes distance between two coordinates in kilometers.
    """
    R = 6371.0  # Earth's radius in km
    
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lng2 - lng1)
    
    a = math.sin(delta_phi / 2.0)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    
    return R * c

def calculate_assignment_scores(issue: Dict[str, Any], team: Dict[str, Any]) -> Tuple[float, float, float, float]:
    """
    Calculates assignment components: distanceScore, expertiseScore, workloadScore, and totalScore.
    Weights: 40% distance, 40% expertise, 20% workload (max total = 100.0).
    """
    # 1. Distance Score (max 100)
    issue_loc = issue.get("location", {})
    issue_lat = issue_loc.get("lat")
    issue_lng = issue_loc.get("lng")

    team_loc = team.get("location", {})
    team_lat = team_loc.get("lat")
    team_lng = team_loc.get("lng")

    if (issue_lat is not None and issue_lng is not None and
            team_lat is not None and team_lng is not None):
        try:
            distance = calculate_haversine_distance(issue_lat, issue_lng, team_lat, team_lng)
            # 100 minus 2 points per km, capped at 0 minimum
            distance_score = max(0.0, 100.0 - (distance * 2.0))
        except Exception:
            distance_score = 0.0
    else:
        # Fallback if coordinates are missing
        distance_score = 50.0

    # 2. Expertise Score (max 100)
    skills = team.get("skills", [])
    category = issue.get("category", "")
    if category in skills:
        expertise_score = 100.0
    else:
        expertise_score = 20.0  # Partial credit: team can still handle unknown categories

    # 3. Workload Score (max 100)
    workload = team.get("currentWorkload", 0)
    # Capped workload scoring: start with 100, lose 25 points per active task
    workload_score = max(0.0, 100.0 - (workload * 25.0))

    # Weighted total: 40% distance + 40% expertise + 20% workload → max = 100.0
    total_score = (distance_score * 0.4) + (expertise_score * 0.4) + (workload_score * 0.2)
    return round(distance_score, 2), round(expertise_score, 2), round(workload_score, 2), round(total_score, 2)

def get_repair_teams() -> List[Dict[str, Any]]:
    """
    Fetches all repair team users from DB.
    """
    db = get_db()
    teams = []
    
    if IS_MOCK_MODE:
        users = db._load().get("users", {})
        for user in users.values():
            if user.get("role") == "repair_team":
                teams.append(user)
    else:
        try:
            docs = db.collection("users").where("role", "==", "repair_team").stream()
            for doc in docs:
                teams.append(doc.to_dict())
        except Exception as e:
            logger.error(f"Error fetching repair teams from Firestore: {e}")
            
    return teams

def auto_assign_repair_team(issue: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Determines the best repair team using smart assignment.
    Returns the selected team profile or None if no teams exist.
    """
    teams = get_repair_teams()
    if not teams:
        return None
        
    best_team = None
    best_score = -1.0
    calculation_logs = []
    
    for team in teams:
        dist_s, exp_s, work_s, total_s = calculate_assignment_scores(issue, team)
        calculation_logs.append({
            "teamId": team["uid"],
            "displayName": team.get("displayName"),
            "distanceScore": dist_s,
            "expertiseScore": exp_s,
            "workloadScore": work_s,
            "totalScore": total_s
        })
        
        if total_s > best_score:
            best_score = total_s
            best_team = team
            
    logger.info(f"Smart Assignment calculations: {calculation_logs}")
    logger.info(f"Assigned team {best_team.get('displayName') if best_team else 'None'} with score {best_score}")
    
    return best_team
