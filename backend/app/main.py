import os
import uuid
from datetime import datetime
from typing import Optional, Dict, Any
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr

from app.db import IS_MOCK_MODE, get_db
from app.auth.dependencies import get_current_user, require_role
from app.auth.auth_service import verify_token

app = FastAPI(
    title="Community Hero AI API",
    description="Backend API for Community Hero AI Civic Operations Platform",
    version="1.0.0",
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request Models
class RegisterRequest(BaseModel):
    email: EmailStr
    displayName: str
    role: str  # "citizen", "repair_team", "authority"
    password: Optional[str] = None  # Used in mock mode
    uid: Optional[str] = None       # Provided by Firebase Auth client in real mode

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

@app.get("/health")
async def health_check():
    return {"status": "ok"}

@app.get("/api/me")
async def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    """
    Returns user details for the authenticated user.
    """
    return {
        "uid": current_user.get("uid"),
        "email": current_user.get("email"),
        "displayName": current_user.get("displayName"),
        "role": current_user.get("role"),
        "reputationPoints": current_user.get("reputationPoints", 0),
        "badges": current_user.get("badges", []),
    }

@app.post("/api/auth/register")
async def register(request: RegisterRequest):
    """
    Registers a new user profile in the database.
    In Mock Mode: Generates a mock UID and returns a mock token.
    In Real Mode: Expects a Firebase UID and writes the profile to Firestore.
    """
    role = request.role
    if role not in ["citizen", "repair_team", "authority"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role. Must be 'citizen', 'repair_team', or 'authority'"
        )

    db = get_db()

    if IS_MOCK_MODE:
        # Check if user already exists
        existing = db.get_user_by_email(request.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User with this email already exists."
            )

        uid = request.uid or f"mock-uid-{str(uuid.uuid4())[:8]}"
        user_data = {
            "uid": uid,
            "email": request.email,
            "displayName": request.displayName,
            "role": role,
            "createdAt": datetime.utcnow().isoformat(),
            "reputationPoints": 0,
            "badges": []
        }
        db.save_user(uid, user_data)
        return {
            "status": "success",
            "user": user_data,
            "token": f"mock-token:{uid}"
        }
    else:
        # Real Firestore registration
        if not request.uid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Firebase uid must be provided in production/real mode."
            )
            
        try:
            from google.cloud import firestore
            
            # Check if document already exists
            doc_ref = db.collection("users").document(request.uid)
            if doc_ref.get().exists:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="User profile already exists in database."
                )
                
            user_data = {
                "uid": request.uid,
                "email": request.email,
                "displayName": request.displayName,
                "role": role,
                "createdAt": firestore.SERVER_TIMESTAMP,
                "reputationPoints": 0,
                "badges": []
            }
            doc_ref.set(user_data)
            return {"status": "success", "user": {**user_data, "createdAt": datetime.utcnow().isoformat()}}
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to create Firestore profile: {str(e)}"
            )

@app.post("/api/auth/login")
async def login(request: LoginRequest):
    """
    Login endpoint. Only active in Mock Mode.
    For production/real mode, login is handled client-side via Firebase SDK.
    """
    if not IS_MOCK_MODE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Login endpoint is only supported in Mock Mode. In production, authenticate via Firebase Client SDK."
        )

    db = get_db()
    user = db.get_user_by_email(request.email)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    # In mock mode, any password works for testing (as requested)
    return {
        "status": "success",
        "user": user,
        "token": f"mock-token:{user['uid']}"
    }

from app.issues import router as issues_router
from app.ai import router as ai_router
from app.repairs import router as repairs_router
from app.analytics import router as analytics_router
from app.predictive import router as predictive_router

# Demo Role Protected Route
@app.get("/api/admin-only")
async def admin_only(current_user: Dict[str, Any] = Depends(require_role("authority"))):
    return {"message": "You have access to this authority-only endpoint!", "user": current_user}

app.include_router(issues_router)
app.include_router(ai_router)
app.include_router(repairs_router)
app.include_router(analytics_router)
app.include_router(predictive_router)


