import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field

from app.db import IS_MOCK_MODE, get_issues_db, get_comments_db
from app.auth.dependencies import get_current_user
from app.gamification import award_reputation_points

router = APIRouter(prefix="/api/issues", tags=["Issues"])

# Category and Severity Options
VALID_CATEGORIES = {
    "pothole",
    "garbage",
    "water_leakage",
    "streetlight_failure",
    "damaged_road",
    "fallen_tree",
    "public_hazard"
}

VALID_SEVERITIES = {
    "low",
    "medium",
    "high",
    "critical"
}

# Pydantic Schemas
class LocationSchema(BaseModel):
    lat: Optional[float] = None
    lng: Optional[float] = None
    address: str = Field(..., min_length=3, max_length=200)

class IssueCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=100)
    description: str = Field(..., min_length=10, max_length=1000)
    category: str
    severity: str
    location: LocationSchema
    mediaUrls: Optional[List[str]] = []

class IssueUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=100)
    description: Optional[str] = Field(None, min_length=10, max_length=1000)
    category: Optional[str] = None
    severity: Optional[str] = None
    location: Optional[LocationSchema] = None
    mediaUrls: Optional[List[str]] = None

# Helper to recalculate verification and priority scores
def recalculate_scores(issue_data: Dict[str, Any]) -> Dict[str, Any]:
    supported_by = issue_data.get("supportedBy", [])
    num_supports = len(supported_by)
    
    updates = issue_data.get("updates", [])
    num_updates = len(updates)
    
    # 1. Verification Score Formula
    verification_score = (num_supports * 5) + (num_updates * 2)
    verification_score = min(verification_score, 100)
    issue_data["verificationScore"] = verification_score
    
    # 2. Priority Score Formula
    severity = issue_data.get("severity", "low")
    severity_weights = {
        "low": 25,
        "medium": 50,
        "high": 75,
        "critical": 100
    }
    severity_weight = severity_weights.get(severity, 25)
    
    citizen_affected_weight = num_supports * 10
    
    # Calculate hours pending
    reported_at_str = issue_data.get("reportedAt")
    hours_pending = 0.0
    if reported_at_str:
        try:
            # Parse ISO timestamp or Firestore timestamp object
            if isinstance(reported_at_str, str):
                clean_str = reported_at_str
                if clean_str.endswith("Z"):
                    clean_str = clean_str[:-1] + "+00:00"
                reported_at_dt = datetime.fromisoformat(clean_str)
            else:
                reported_at_dt = reported_at_str
            
            # Use UTC comparison
            from datetime import timezone
            now_dt = datetime.now(timezone.utc)
            if reported_at_dt.tzinfo is None:
                reported_at_dt = reported_at_dt.replace(tzinfo=timezone.utc)
            
            delta = now_dt - reported_at_dt
            hours_pending = max(0.0, delta.total_seconds() / 3600.0)
        except Exception:
            hours_pending = 0.0
            
    hours_pending_weight = min(hours_pending, 100.0)
    
    priority_score = (
        (severity_weight * 0.4) +
        (verification_score * 0.3) +
        (citizen_affected_weight * 0.2) +
        (hours_pending_weight * 0.1)
    )
    
    issue_data["priorityScore"] = round(priority_score, 2)
    issue_data["votes"] = num_supports
    
    return issue_data

@router.post("", response_model=Dict[str, Any], status_code=status.HTTP_201_CREATED)
async def create_issue(payload: IssueCreate, current_user: Dict[str, Any] = Depends(get_current_user)):
    """
    Creates a new issue report. Accessible to all authenticated users.
    """
    if payload.category not in VALID_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid category. Allowed values: {list(VALID_CATEGORIES)}"
        )
    if payload.severity not in VALID_SEVERITIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid severity. Allowed values: {list(VALID_SEVERITIES)}"
        )

    issue_id = str(uuid.uuid4())
    
    # Assemble issue structure
    issue_data = {
        "id": issue_id,
        "title": payload.title,
        "description": payload.description,
        "category": payload.category,
        "severity": payload.severity,
        "status": "reported",
        "reportedBy": current_user["uid"],
        "location": payload.location.model_dump(),
        "mediaUrls": payload.mediaUrls or [],
        "verificationScore": 0,
        "priorityScore": 0,
        "supportedBy": [],
        "votes": 0,
        "updates": []
    }

    db = get_issues_db()

    if IS_MOCK_MODE:
        issue_data["reportedAt"] = datetime.utcnow().isoformat()
        issue_data = recalculate_scores(issue_data)
        db.save_issue(issue_id, issue_data)
    else:
        # Real Firestore Write
        try:
            from google.cloud import firestore
            issue_data["reportedAt"] = firestore.SERVER_TIMESTAMP
            # Run initial recalculate locally
            issue_data = recalculate_scores(issue_data)
            db.collection("issues").document(issue_id).set(issue_data)
            # Fetch back to resolve timestamp to ISO string for output response
            doc = db.collection("issues").document(issue_id).get()
            fetched = doc.to_dict()
            if fetched and isinstance(fetched.get("reportedAt"), datetime):
                fetched["reportedAt"] = fetched["reportedAt"].isoformat()
            # Award points
            award_reputation_points(current_user["uid"], 10)
            return fetched or issue_data
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to save issue to Firestore: {str(e)}"
            )

    award_reputation_points(current_user["uid"], 10)
    return issue_data

@router.get("", response_model=List[Dict[str, Any]])
async def get_issues(
    search: Optional[str] = Query(None, description="Search in title, description, or address"),
    category: Optional[str] = Query(None, description="Filter by category"),
    severity: Optional[str] = Query(None, description="Filter by severity"),
):
    """
    Returns a list of all issue reports, optionally filtered.
    """
    db = get_issues_db()
    all_issues = []

    if IS_MOCK_MODE:
        all_issues = db.get_all_issues()
    else:
        # Firestore retrieve
        try:
            docs = db.collection("issues").stream()
            for doc in docs:
                issue = doc.to_dict()
                # Format timestamp
                if "reportedAt" in issue and not isinstance(issue["reportedAt"], str):
                    issue["reportedAt"] = issue["reportedAt"].isoformat()
                all_issues.append(issue)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to fetch issues from Firestore: {str(e)}"
            )

    # Apply filters in memory
    filtered_issues = []
    for issue in all_issues:
        # Category Filter
        if category and issue.get("category") != category:
            continue
        
        # Severity Filter
        if severity and issue.get("severity") != severity:
            continue

        # Search Query
        if search:
            search_lower = search.lower()
            title = issue.get("title", "").lower()
            desc = issue.get("description", "").lower()
            addr = issue.get("location", {}).get("address", "").lower()
            if search_lower not in title and search_lower not in desc and search_lower not in addr:
                continue

        filtered_issues.append(issue)

    # Sort by reportedAt descending
    try:
        filtered_issues.sort(key=lambda x: x.get("reportedAt", ""), reverse=True)
    except Exception:
        pass

    return filtered_issues

@router.get("/{id}", response_model=Dict[str, Any])
async def get_issue(id: str):
    """
    Returns the details of a single issue report.
    """
    db = get_issues_db()
    issue = None

    if IS_MOCK_MODE:
        issue = db.get_issue(id)
    else:
        try:
            doc = db.collection("issues").document(id).get()
            if doc.exists:
                issue = doc.to_dict()
                if "reportedAt" in issue and not isinstance(issue["reportedAt"], str):
                    issue["reportedAt"] = issue["reportedAt"].isoformat()
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Database error: {str(e)}"
            )

    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Issue with ID '{id}' not found."
        )

    return issue

@router.put("/{id}", response_model=Dict[str, Any])
async def update_issue(
    id: str,
    payload: IssueUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Updates an issue report. Restricted: Only the creator of the issue can edit it.
    """
    db = get_issues_db()
    issue = None

    if IS_MOCK_MODE:
        issue = db.get_issue(id)
    else:
        try:
            doc = db.collection("issues").document(id).get()
            if doc.exists:
                issue = doc.to_dict()
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Issue with ID '{id}' not found."
        )

    # Security Guard: Only the creator can edit
    if issue.get("reportedBy") != current_user["uid"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Permission denied. Only the creator of this issue can edit it."
        )

    # Validation
    updates = {}
    if payload.title is not None:
        updates["title"] = payload.title
    if payload.description is not None:
        updates["description"] = payload.description
    if payload.category is not None:
        if payload.category not in VALID_CATEGORIES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid category. Allowed values: {list(VALID_CATEGORIES)}"
            )
        updates["category"] = payload.category
    if payload.severity is not None:
        if payload.severity not in VALID_SEVERITIES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid severity. Allowed values: {list(VALID_SEVERITIES)}"
            )
        updates["severity"] = payload.severity
    if payload.location is not None:
        updates["location"] = payload.location.model_dump()
    if payload.mediaUrls is not None:
        updates["mediaUrls"] = payload.mediaUrls

    # Update state
    updated_issue = {**issue, **updates}
    updated_issue = recalculate_scores(updated_issue)

    if IS_MOCK_MODE:
        db.save_issue(id, updated_issue)
    else:
        try:
            db.collection("issues").document(id).set(updated_issue)
            # Re-fetch formatted doc
            doc = db.collection("issues").document(id).get()
            updated_issue = doc.to_dict()
            if updated_issue and "reportedAt" in updated_issue and not isinstance(updated_issue["reportedAt"], str):
                updated_issue["reportedAt"] = updated_issue["reportedAt"].isoformat()
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to update Firestore document: {str(e)}"
            )

    return updated_issue or {}

@router.delete("/{id}", status_code=status.HTTP_200_OK)
async def delete_issue(id: str, current_user: Dict[str, Any] = Depends(get_current_user)):
    """
    Deletes an issue report. Restricted: Only the creator or users with 'authority' role can delete.
    """
    db = get_issues_db()
    issue = None

    if IS_MOCK_MODE:
        issue = db.get_issue(id)
    else:
        try:
            doc = db.collection("issues").document(id).get()
            if doc.exists:
                issue = doc.to_dict()
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Issue with ID '{id}' not found."
        )

    # Security Guard: Only creator OR authority can delete. Repair team can never delete.
    if current_user.get("role") == "repair_team":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Permission denied. Repair teams are not authorized to delete issues."
        )

    is_owner = issue.get("reportedBy") == current_user["uid"]
    is_authority = current_user.get("role") == "authority"

    if not is_owner and not is_authority:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Permission denied. Only the creator of the issue or an authority officer can delete it."
        )

    if IS_MOCK_MODE:
        db.delete_issue(id)
    else:
        try:
            db.collection("issues").document(id).delete()
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to delete Firestore document: {str(e)}"
            )

    return {"status": "success", "message": f"Issue '{id}' has been deleted."}

# Comment and Update Schemas
class CommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=500)

class UpdateCreate(BaseModel):
    updateText: str = Field(..., min_length=5, max_length=1000)
    status: Optional[str] = None

# Support Endpoints
@router.post("/{id}/support", response_model=Dict[str, Any])
async def support_issue(id: str, current_user: Dict[str, Any] = Depends(get_current_user)):
    db = get_issues_db()
    issue = None
    
    if IS_MOCK_MODE:
        issue = db.get_issue(id)
    else:
        try:
            doc = db.collection("issues").document(id).get()
            if doc.exists:
                issue = doc.to_dict()
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Issue with ID '{id}' not found.")
        
    user_uid = current_user["uid"]
    
    # Rule: Cannot support own issue
    if issue.get("reportedBy") == user_uid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot support your own reported issue.")
        
    supported_by = issue.get("supportedBy", [])
    if user_uid in supported_by:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You have already supported this issue.")
        
    supported_by.append(user_uid)
    issue["supportedBy"] = supported_by
    
    # Recalculate
    issue = recalculate_scores(issue)
    
    if IS_MOCK_MODE:
        db.save_issue(id, issue)
    else:
        try:
            db.collection("issues").document(id).set(issue)
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    award_reputation_points(current_user["uid"], 2)
    return issue

@router.delete("/{id}/support", response_model=Dict[str, Any])
async def remove_support_issue(id: str, current_user: Dict[str, Any] = Depends(get_current_user)):
    db = get_issues_db()
    issue = None
    
    if IS_MOCK_MODE:
        issue = db.get_issue(id)
    else:
        try:
            doc = db.collection("issues").document(id).get()
            if doc.exists:
                issue = doc.to_dict()
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Issue with ID '{id}' not found.")
        
    user_uid = current_user["uid"]
    supported_by = issue.get("supportedBy", [])
    if user_uid not in supported_by:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You have not supported this issue.")
        
    supported_by.remove(user_uid)
    issue["supportedBy"] = supported_by
    
    # Recalculate
    issue = recalculate_scores(issue)
    
    if IS_MOCK_MODE:
        db.save_issue(id, issue)
    else:
        try:
            db.collection("issues").document(id).set(issue)
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    return issue

# Comment Endpoints
@router.post("/{id}/comments", response_model=Dict[str, Any], status_code=status.HTTP_201_CREATED)
async def add_comment(id: str, payload: CommentCreate, current_user: Dict[str, Any] = Depends(get_current_user)):
    # Check if issue exists
    issues_db = get_issues_db()
    issue = None
    if IS_MOCK_MODE:
        issue = issues_db.get_issue(id)
    else:
        try:
            doc = issues_db.collection("issues").document(id).get()
            if doc.exists:
                issue = doc.to_dict()
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Issue with ID '{id}' not found.")
        
    comments_db = get_comments_db()
    comment_id = str(uuid.uuid4())
    comment_data = {
        "id": comment_id,
        "issueId": id,
        "userId": current_user["uid"],
        "userName": current_user.get("displayName") or "Anonymous Citizen",
        "content": payload.content,
        "createdAt": datetime.utcnow().isoformat()
    }
    
    if IS_MOCK_MODE:
        comments_db.add_comment(comment_data)
    else:
        try:
            comments_db.collection("comments").document(comment_id).set(comment_data)
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    award_reputation_points(current_user["uid"], 1)
    return comment_data

@router.get("/{id}/comments", response_model=List[Dict[str, Any]])
async def get_comments(id: str):
    # Check if issue exists
    issues_db = get_issues_db()
    issue = None
    if IS_MOCK_MODE:
        issue = issues_db.get_issue(id)
    else:
        try:
            doc = issues_db.collection("issues").document(id).get()
            if doc.exists:
                issue = doc.to_dict()
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Issue with ID '{id}' not found.")
        
    comments_db = get_comments_db()
    comments = []
    
    if IS_MOCK_MODE:
        comments = comments_db.get_comments_for_issue(id)
    else:
        try:
            docs = comments_db.collection("comments").where("issueId", "==", id).stream()
            for doc in docs:
                c = doc.to_dict()
                if "createdAt" in c and not isinstance(c["createdAt"], str):
                    c["createdAt"] = c["createdAt"].isoformat()
                comments.append(c)
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    # Sort comments by createdAt ascending (conversation view)
    try:
        comments.sort(key=lambda x: x.get("createdAt", ""))
    except Exception:
        pass
        
    return comments

# Updates Endpoint
@router.post("/{id}/updates", response_model=Dict[str, Any])
async def add_update(id: str, payload: UpdateCreate, current_user: Dict[str, Any] = Depends(get_current_user)):
    db = get_issues_db()
    issue = None
    
    if IS_MOCK_MODE:
        issue = db.get_issue(id)
    else:
        try:
            doc = db.collection("issues").document(id).get()
            if doc.exists:
                issue = doc.to_dict()
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Issue with ID '{id}' not found.")
        
    updates = issue.get("updates", [])
    new_update = {
        "id": str(uuid.uuid4()),
        "updateText": payload.updateText,
        "status": payload.status or issue.get("status", "reported"),
        "userId": current_user["uid"],
        "userName": current_user.get("displayName") or "Reporter",
        "createdAt": datetime.utcnow().isoformat()
    }
    
    updates.append(new_update)
    issue["updates"] = updates
    
    # Recalculate scores and status
    if payload.status:
        issue["status"] = payload.status
    issue = recalculate_scores(issue)
    
    if IS_MOCK_MODE:
        db.save_issue(id, issue)
    else:
        try:
            db.collection("issues").document(id).set(issue)
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    return issue
