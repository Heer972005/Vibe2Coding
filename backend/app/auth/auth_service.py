import logging
from typing import Dict, Any, Optional
from fastapi import HTTPException, status
from app.db import IS_MOCK_MODE, get_db

logger = logging.getLogger("uvicorn")

def verify_token(token: str) -> Dict[str, Any]:
    """
    Verifies a Firebase ID token or a Mock token depending on the current mode.
    Returns the decoded token claims if valid.
    """
    if IS_MOCK_MODE:
        # Mock verification logic
        if not token.startswith("mock-token:"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid mock token format. Must start with 'mock-token:'",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        uid = token.split("mock-token:")[1]
        db = get_db()
        user = db.get_user(uid)
        
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found in mock database.",
                headers={"WWW-Authenticate": "Bearer"},
            )
            
        # Return mock claims similar to Firebase
        return {
            "uid": user["uid"],
            "email": user["email"],
            "name": user["displayName"],
            "role": user.get("role", "citizen")
        }
        
    else:
        # Real Firebase Auth verification
        try:
            from firebase_admin import auth
            decoded_token = auth.verify_id_token(token)
            return decoded_token
        except Exception as e:
            logger.error(f"Firebase token verification failed: {e}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Invalid authentication token: {str(e)}",
                headers={"WWW-Authenticate": "Bearer"},
            )
