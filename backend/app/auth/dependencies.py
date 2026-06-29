from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import List, Dict, Any
from app.db import IS_MOCK_MODE, get_db
from app.auth.auth_service import verify_token

security = HTTPBearer()

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Dict[str, Any]:
    """
    FastAPI dependency to retrieve the currently authenticated user.
    Extracts and verifies the token, then fetches user details and role from Firestore/Mock database.
    """
    token = credentials.credentials
    claims = verify_token(token)
    uid = claims.get("uid")
    
    db = get_db()
    
    if IS_MOCK_MODE:
        user = db.get_user(uid)
    else:
        # Fetch from real Firestore
        try:
            doc_ref = db.collection("users").document(uid)
            doc = doc_ref.get()
            if doc.exists:
                user = doc.to_dict()
            else:
                user = None
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Database error: {str(e)}"
            )
            
    if not user:
        # If authenticated in Auth but user profile doesn't exist in Firestore,
        # create a default citizen profile.
        user_data = {
            "uid": uid,
            "email": claims.get("email"),
            "displayName": claims.get("name") or claims.get("email", "").split("@")[0],
            "role": "citizen",
            "reputationPoints": 0,
            "badges": []
        }
        
        if IS_MOCK_MODE:
            db.save_user(uid, user_data)
        else:
            from google.cloud import firestore
            user_data["createdAt"] = firestore.SERVER_TIMESTAMP
            db.collection("users").document(uid).set(user_data)
            
        user = user_data
        
    return user

class RoleChecker:
    """
    Dependency helper to enforce specific user roles.
    """
    def __init__(self, allowed_roles: List[str]):
        self.allowed_roles = allowed_roles

    def __call__(self, current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        user_role = current_user.get("role")
        if user_role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. User role '{user_role}' is not in allowed roles: {self.allowed_roles}."
            )
        return current_user

def require_role(role: str):
    """Shortcut dependency helper for a single role requirement."""
    return RoleChecker([role])
