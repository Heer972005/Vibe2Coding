from app.db import get_db, IS_MOCK_MODE
import logging

logger = logging.getLogger("uvicorn")

# Reputation point rules:
# Report issue: +10
# Support issue: +2
# Comment: +1
# Verify resolution: +5
# Repair completed: +25

# Badges definitions:
# Community Starter
# Issue Spotter
# Community Helper
# Neighborhood Hero
# Civic Champion
# Community Legend

BADGE_RULES = [
    # (points_threshold, badge_name)
    (10, "Community Starter"),
    (30, "Issue Spotter"),
    (50, "Community Helper"),
    (100, "Neighborhood Hero"),
    (200, "Civic Champion"),
    (500, "Community Legend"),
]

def award_reputation_points(user_id: str, points: int):
    if not user_id:
        return
    db = get_db()
    
    if IS_MOCK_MODE:
        user = db.get_user(user_id)
        if not user:
            return
        
        current_points = user.get("reputationPoints", 0)
        new_points = max(0, current_points + points)
        user["reputationPoints"] = new_points
        
        # Check badges
        badges = user.get("badges", [])
        new_badges = list(badges)
        for threshold, badge_name in BADGE_RULES:
            if new_points >= threshold and badge_name not in new_badges:
                new_badges.append(badge_name)
        user["badges"] = new_badges
        db.save_user(user_id, user)
        logger.info(f"Awarded {points} points to user {user_id}. Total: {new_points}. Badges: {new_badges}")
    else:
        try:
            doc_ref = db.collection("users").document(user_id)
            doc = doc_ref.get()
            if doc.exists:
                user = doc.to_dict()
                current_points = user.get("reputationPoints", 0)
                new_points = max(0, current_points + points)
                
                # Check badges
                badges = user.get("badges", [])
                new_badges = list(badges)
                for threshold, badge_name in BADGE_RULES:
                    if new_points >= threshold and badge_name not in new_badges:
                        new_badges.append(badge_name)
                
                doc_ref.update({
                    "reputationPoints": new_points,
                    "badges": new_badges
                })
                logger.info(f"Awarded {points} points to user {user_id}. Total: {new_points}. Badges: {new_badges}")
        except Exception as e:
            logger.error(f"Failed to award reputation points to user {user_id}: {e}")
