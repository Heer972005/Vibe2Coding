import uuid
import logging
from datetime import datetime
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.db import IS_MOCK_MODE, get_db, get_issues_db, get_repairs_db
from app.auth.dependencies import get_current_user, require_role
from app.services.assignment_service import auto_assign_repair_team
from app.gamification import award_reputation_points

logger = logging.getLogger("uvicorn")
router = APIRouter(prefix="/api", tags=["Repairs"])

# Request Payloads
class AssignmentPayload(BaseModel):
    assignedTeamId: Optional[str] = None

class StartRepairPayload(BaseModel):
    beforeImage: Optional[str] = None

class CompleteRepairPayload(BaseModel):
    afterImage: Optional[str] = None
    notes: Optional[str] = ""

class ProgressUpdatePayload(BaseModel):
    updateText: str = Field(..., min_length=3, max_length=500)
    status: Optional[str] = None
    imageUrl: Optional[str] = None

# Helper to update repair workload
def update_user_workload(uid: str, delta: int):
    db = get_db()
    if IS_MOCK_MODE:
        user = db.get_user(uid)
        if user:
            workload = user.get("currentWorkload", 0)
            user["currentWorkload"] = max(0, workload + delta)
            db.save_user(uid, user)
    else:
        try:
            doc_ref = db.collection("users").document(uid)
            doc = doc_ref.get()
            if doc.exists:
                user = doc.to_dict()
                workload = user.get("currentWorkload", 0)
                doc_ref.update({"currentWorkload": max(0, workload + delta)})
        except Exception as e:
            logger.error(f"Failed to update user workload: {e}")

# Helper to get user profile (specifically to display displayName)
def get_user_profile(uid: str) -> Optional[Dict[str, Any]]:
    db = get_db()
    if IS_MOCK_MODE:
        return db.get_user(uid)
    else:
        try:
            doc = db.collection("users").document(uid).get()
            if doc.exists:
                return doc.to_dict()
        except Exception:
            pass
    return None

@router.post("/issues/{id}/assign", response_model=Dict[str, Any])
async def assign_repair_team(
    id: str,
    payload: AssignmentPayload,
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Assigns a repair team manually or automatically using the Smart Assignment Engine.
    Only accessible by Authority users.
    """
    issues_db = get_issues_db()
    repairs_db = get_repairs_db()
    
    # 1. Fetch issue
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
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Issue '{id}' not found.")
        
    # 2. Determine target repair team
    selected_team = None
    if payload.assignedTeamId:
        # Manual Assignment
        db = get_db()
        if IS_MOCK_MODE:
            team_profile = db.get_user(payload.assignedTeamId)
        else:
            try:
                doc = db.collection("users").document(payload.assignedTeamId).get()
                team_profile = doc.to_dict() if doc.exists else None
            except Exception as e:
                raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
                
        if not team_profile or team_profile.get("role") != "repair_team":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"User '{payload.assignedTeamId}' is not a valid repair team."
            )
        selected_team = team_profile
    else:
        # Smart Assignment
        selected_team = auto_assign_repair_team(issue)
        if not selected_team:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Smart assignment failed: No available repair teams found in database."
            )
            
    # 3. Create repair task record
    repair_id = str(uuid.uuid4())
    repair_data = {
        "id": repair_id,
        "issueId": id,
        "assignedTeamId": selected_team["uid"],
        "assignedAt": datetime.utcnow().isoformat(),
        "acceptedAt": None,
        "completedAt": None,
        "status": "pending",
        "beforeImage": None,
        "afterImage": None,
        "notes": ""
    }
    
    # 4. Update issue state
    issue["status"] = "assigned"
    issue["assignedTeamId"] = selected_team["uid"]
    issue["assignedTeamName"] = selected_team.get("displayName") or "Assigned Crew"
    issue["repairStatus"] = "pending"
    issue["repairId"] = repair_id
    
    # Add update timeline log
    updates = issue.get("updates", [])
    updates.append({
        "id": str(uuid.uuid4()),
        "updateText": f"Issue assigned to {selected_team.get('displayName')}.",
        "status": "assigned",
        "userId": current_user["uid"],
        "userName": current_user.get("displayName") or "Authority",
        "createdAt": datetime.utcnow().isoformat()
    })
    issue["updates"] = updates
    
    # Save back
    if IS_MOCK_MODE:
        repairs_db.save_repair(repair_id, repair_data)
        issues_db.save_issue(id, issue)
    else:
        try:
            repairs_db.collection("repairs").document(repair_id).set(repair_data)
            issues_db.collection("issues").document(id).set(issue)
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    return {
        "status": "success",
        "repair": repair_data,
        "issue": issue
    }

@router.post("/repairs/{id}/accept", response_model=Dict[str, Any])
async def accept_repair_task(
    id: str,
    current_user: Dict[str, Any] = Depends(require_role("repair_team"))
):
    repairs_db = get_repairs_db()
    issues_db = get_issues_db()
    
    # 1. Fetch repair task
    repair = None
    if IS_MOCK_MODE:
        repair = repairs_db.get_repair(id)
    else:
        try:
            doc = repairs_db.collection("repairs").document(id).get()
            repair = doc.to_dict() if doc.exists else None
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not repair:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Repair task '{id}' not found.")
        
    # Guard: Only the assigned team can accept
    if repair.get("assignedTeamId") != current_user["uid"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied. Only the assigned repair team can accept this task.")
        
    # 2. Update status and dates
    repair["status"] = "accepted"
    repair["acceptedAt"] = datetime.utcnow().isoformat()
    
    # 3. Update team workload
    update_user_workload(current_user["uid"], 1)
    
    # 4. Fetch and update issue
    issue_id = repair["issueId"]
    issue = None
    if IS_MOCK_MODE:
        issue = issues_db.get_issue(issue_id)
    else:
        try:
            doc = issues_db.collection("issues").document(issue_id).get()
            issue = doc.to_dict() if doc.exists else None
        except Exception:
            pass
            
    if issue:
        issue["repairStatus"] = "accepted"
        updates = issue.get("updates", [])
        updates.append({
            "id": str(uuid.uuid4()),
            "updateText": f"Assignment accepted by {current_user.get('displayName')}.",
            "status": "assigned",
            "userId": current_user["uid"],
            "userName": current_user.get("displayName") or "Repair Crew",
            "createdAt": datetime.utcnow().isoformat()
        })
        issue["updates"] = updates
        
        if IS_MOCK_MODE:
            issues_db.save_issue(issue_id, issue)
        else:
            issues_db.collection("issues").document(issue_id).set(issue)
            
    if IS_MOCK_MODE:
        repairs_db.save_repair(id, repair)
    else:
        repairs_db.collection("repairs").document(id).set(repair)
        
    return repair

@router.post("/repairs/{id}/reject", response_model=Dict[str, Any])
async def reject_repair_task(
    id: str,
    current_user: Dict[str, Any] = Depends(require_role("repair_team"))
):
    repairs_db = get_repairs_db()
    issues_db = get_issues_db()
    
    # 1. Fetch repair task
    repair = None
    if IS_MOCK_MODE:
        repair = repairs_db.get_repair(id)
    else:
        try:
            doc = repairs_db.collection("repairs").document(id).get()
            repair = doc.to_dict() if doc.exists else None
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not repair:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Repair task '{id}' not found.")
        
    # Guard: Only the assigned team can reject
    if repair.get("assignedTeamId") != current_user["uid"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied. Only the assigned repair team can reject this task.")
        
    previous_status = repair.get("status")
    repair["status"] = "rejected"
    
    # 2. If it was active (accepted/in_progress), reduce workload
    if previous_status in ["accepted", "in_progress"]:
        update_user_workload(current_user["uid"], -1)
        
    # 3. Reset issue back to reported
    issue_id = repair["issueId"]
    issue = None
    if IS_MOCK_MODE:
        issue = issues_db.get_issue(issue_id)
    else:
        try:
            doc = issues_db.collection("issues").document(issue_id).get()
            issue = doc.to_dict() if doc.exists else None
        except Exception:
            pass
            
    if issue:
        issue["status"] = "reported"
        issue["assignedTeamId"] = None
        issue["assignedTeamName"] = None
        issue["repairStatus"] = "rejected"
        issue["repairId"] = None
        
        updates = issue.get("updates", [])
        updates.append({
            "id": str(uuid.uuid4()),
            "updateText": f"Assignment rejected by {current_user.get('displayName')}. Issue returned to reported status.",
            "status": "reported",
            "userId": current_user["uid"],
            "userName": current_user.get("displayName") or "Repair Crew",
            "createdAt": datetime.utcnow().isoformat()
        })
        issue["updates"] = updates
        
        if IS_MOCK_MODE:
            issues_db.save_issue(issue_id, issue)
        else:
            issues_db.collection("issues").document(issue_id).set(issue)
            
    if IS_MOCK_MODE:
        repairs_db.save_repair(id, repair)
    else:
        repairs_db.collection("repairs").document(id).set(repair)
        
    return repair

@router.post("/repairs/{id}/start", response_model=Dict[str, Any])
async def start_repair_task(
    id: str,
    payload: StartRepairPayload,
    current_user: Dict[str, Any] = Depends(require_role("repair_team"))
):
    repairs_db = get_repairs_db()
    issues_db = get_issues_db()
    
    # 1. Fetch repair task
    repair = None
    if IS_MOCK_MODE:
        repair = repairs_db.get_repair(id)
    else:
        try:
            doc = repairs_db.collection("repairs").document(id).get()
            repair = doc.to_dict() if doc.exists else None
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not repair:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Repair task '{id}' not found.")
        
    # Guard: Only the assigned team can start
    if repair.get("assignedTeamId") != current_user["uid"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied. Only the assigned repair team can modify this task.")
        
    # Update workload if not previously accepted (transition directly from pending)
    if repair.get("status") == "pending":
        update_user_workload(current_user["uid"], 1)
        
    repair["status"] = "in_progress"
    if payload.beforeImage:
        repair["beforeImage"] = payload.beforeImage
        
    # 2. Fetch and update issue
    issue_id = repair["issueId"]
    issue = None
    if IS_MOCK_MODE:
        issue = issues_db.get_issue(issue_id)
    else:
        try:
            doc = issues_db.collection("issues").document(issue_id).get()
            issue = doc.to_dict() if doc.exists else None
        except Exception:
            pass
            
    if issue:
        issue["status"] = "in_progress"
        issue["repairStatus"] = "in_progress"
        
        # Append beforeImage if present
        if payload.beforeImage and payload.beforeImage not in issue.get("mediaUrls", []):
            media = issue.get("mediaUrls", [])
            media.append(payload.beforeImage)
            issue["mediaUrls"] = media
            
        updates = issue.get("updates", [])
        updates.append({
            "id": str(uuid.uuid4()),
            "updateText": f"Repair crew started repair works.",
            "status": "in_progress",
            "userId": current_user["uid"],
            "userName": current_user.get("displayName") or "Repair Crew",
            "createdAt": datetime.utcnow().isoformat()
        })
        issue["updates"] = updates
        
        if IS_MOCK_MODE:
            issues_db.save_issue(issue_id, issue)
        else:
            issues_db.collection("issues").document(issue_id).set(issue)
            
    if IS_MOCK_MODE:
        repairs_db.save_repair(id, repair)
    else:
        repairs_db.collection("repairs").document(id).set(repair)
        
    return repair

@router.post("/repairs/{id}/complete", response_model=Dict[str, Any])
async def complete_repair_task(
    id: str,
    payload: CompleteRepairPayload,
    current_user: Dict[str, Any] = Depends(require_role("repair_team"))
):
    repairs_db = get_repairs_db()
    issues_db = get_issues_db()
    
    # 1. Fetch repair task
    repair = None
    if IS_MOCK_MODE:
        repair = repairs_db.get_repair(id)
    else:
        try:
            doc = repairs_db.collection("repairs").document(id).get()
            repair = doc.to_dict() if doc.exists else None
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not repair:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Repair task '{id}' not found.")
        
    # Guard: Only the assigned team can complete
    if repair.get("assignedTeamId") != current_user["uid"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied. Only the assigned repair team can complete this task.")
        
    previous_status = repair.get("status")
    repair["status"] = "completed"
    repair["completedAt"] = datetime.utcnow().isoformat()
    
    if payload.afterImage:
        repair["afterImage"] = payload.afterImage
    if payload.notes:
        repair["notes"] = payload.notes
        
    # 2. Update workload (-1 active task)
    if previous_status in ["accepted", "in_progress"]:
        update_user_workload(current_user["uid"], -1)
        
    # 3. Fetch and resolve issue to completed status
    issue_id = repair["issueId"]
    issue = None
    if IS_MOCK_MODE:
        issue = issues_db.get_issue(issue_id)
    else:
        try:
            doc = issues_db.collection("issues").document(issue_id).get()
            issue = doc.to_dict() if doc.exists else None
        except Exception:
            pass
            
    if issue:
        issue["status"] = "resolved"
        issue["repairStatus"] = "completed"
        
        # Append afterImage if present
        if payload.afterImage and payload.afterImage not in issue.get("mediaUrls", []):
            media = issue.get("mediaUrls", [])
            media.append(payload.afterImage)
            issue["mediaUrls"] = media
            
        updates = issue.get("updates", [])
        updates.append({
            "id": str(uuid.uuid4()),
            "updateText": f"Repair completed. Notes: {payload.notes or 'No notes provided.'}",
            "status": "resolved",
            "userId": current_user["uid"],
            "userName": current_user.get("displayName") or "Repair Crew",
            "createdAt": datetime.utcnow().isoformat()
        })
        issue["updates"] = updates
        
        if IS_MOCK_MODE:
            issues_db.save_issue(issue_id, issue)
        else:
            issues_db.collection("issues").document(issue_id).set(issue)
            
    if IS_MOCK_MODE:
        repairs_db.save_repair(id, repair)
    else:
        repairs_db.collection("repairs").document(id).set(repair)
        
    award_reputation_points(current_user["uid"], 25)
    return repair

@router.get("/repair-tasks", response_model=List[Dict[str, Any]])
async def list_repair_tasks(
    current_user: Dict[str, Any] = Depends(require_role("repair_team"))
):
    """
    Returns tasks assigned to the currently authenticated repair team user.
    """
    repairs_db = get_repairs_db()
    issues_db = get_issues_db()
    
    # 1. Fetch repairs
    repairs = []
    if IS_MOCK_MODE:
        all_repairs = repairs_db.get_all_repairs()
        repairs = [r for r in all_repairs if r.get("assignedTeamId") == current_user["uid"]]
    else:
        try:
            docs = repairs_db.collection("repairs").where("assignedTeamId", "==", current_user["uid"]).stream()
            for doc in docs:
                repairs.append(doc.to_dict())
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    # 2. Package with issue info
    results = []
    for r in repairs:
        issue = None
        issue_id = r["issueId"]
        if IS_MOCK_MODE:
            issue = issues_db.get_issue(issue_id)
        else:
            try:
                doc = issues_db.collection("issues").document(issue_id).get()
                issue = doc.to_dict() if doc.exists else None
            except Exception:
                pass
                
        results.append({
            "repair": r,
            "issue": issue
        })
        
    # Sort tasks so pending/active tasks appear first
    status_order = {"in_progress": 0, "accepted": 1, "pending": 2, "completed": 3, "rejected": 4}
    results.sort(key=lambda x: status_order.get(x["repair"].get("status", "pending"), 10))
    
    return results

@router.get("/repair-teams", response_model=List[Dict[str, Any]])
async def list_repair_teams(
    current_user: Dict[str, Any] = Depends(require_role("authority"))
):
    """
    Returns all repair teams in the system. Accessible by Authority users.
    """
    from app.services.assignment_service import get_repair_teams
    return get_repair_teams()


@router.get("/repairs/{id}", response_model=Dict[str, Any])
async def get_repair(
    id: str,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Returns details of a single repair task.
    Accessible to authority users and the assigned repair team.
    """
    repairs_db = get_repairs_db()
    repair = None
    if IS_MOCK_MODE:
        repair = repairs_db.get_repair(id)
    else:
        try:
            doc = repairs_db.collection("repairs").document(id).get()
            repair = doc.to_dict() if doc.exists else None
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    if not repair:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Repair task '{id}' not found.")

    user_role = current_user.get("role")
    if user_role not in ["authority"] and repair.get("assignedTeamId") != current_user["uid"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    return repair


@router.post("/repairs/{id}/verify", response_model=Dict[str, Any])
async def verify_repair_task(
    id: str,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Runs AI verification on a completed repair by comparing before/after images.
    Accessible to authority users and the assigned repair team.
    Persists verificationResult on the repair record and the linked issue record.
    """
    from app.services.repair_verification_service import verify_repair

    repairs_db = get_repairs_db()
    issues_db = get_issues_db()

    # 1. Fetch repair
    repair = None
    if IS_MOCK_MODE:
        repair = repairs_db.get_repair(id)
    else:
        try:
            doc = repairs_db.collection("repairs").document(id).get()
            repair = doc.to_dict() if doc.exists else None
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    if not repair:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Repair task '{id}' not found.")

    # 2. Guard: must be completed
    if repair.get("status") != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification can only be run on completed repair tasks."
        )

    # 3. Guard: authority or assigned team only
    user_role = current_user.get("role")
    if user_role not in ["authority"] and repair.get("assignedTeamId") != current_user["uid"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Only the assigned repair team or an authority officer can verify this repair."
        )

    # 4. Run AI verification
    result = verify_repair(
        before_image=repair.get("beforeImage") or "",
        after_image=repair.get("afterImage") or ""
    )

    # 5. Build and persist verificationResult on repair
    verification_result = {
        "status": result["status"],
        "feedback": result["feedback"],
        "confidence": result["confidence"],
        "verifiedAt": datetime.utcnow().isoformat()
    }
    repair["verificationResult"] = verification_result

    if IS_MOCK_MODE:
        repairs_db.save_repair(id, repair)
    else:
        try:
            repairs_db.collection("repairs").document(id).set(repair)
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    # 6. Also persist verificationResult on the linked issue record
    issue_id = repair.get("issueId")
    if issue_id:
        issue = None
        if IS_MOCK_MODE:
            issue = issues_db.get_issue(issue_id)
        else:
            try:
                doc = issues_db.collection("issues").document(issue_id).get()
                issue = doc.to_dict() if doc.exists else None
            except Exception:
                pass

        if issue:
            issue["verificationResult"] = verification_result
            if IS_MOCK_MODE:
                issues_db.save_issue(issue_id, issue)
            else:
                try:
                    issues_db.collection("issues").document(issue_id).set(issue)
                except Exception:
                    pass

    award_reputation_points(current_user["uid"], 5)
    return {
        "status": result["status"],
        "feedback": result["feedback"],
        "confidence": result["confidence"]
    }


@router.post("/repairs/{id}/progress", response_model=Dict[str, Any])
async def add_repair_progress(
    id: str,
    payload: ProgressUpdatePayload,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Adds a progress update / timeline milestone to a repair task.
    Restricted: Only the assigned repair team or an authority officer can post progress.
    """
    repairs_db = get_repairs_db()
    issues_db = get_issues_db()
    
    # 1. Fetch repair
    repair = None
    if IS_MOCK_MODE:
        repair = repairs_db.get_repair(id)
    else:
        try:
            doc = repairs_db.collection("repairs").document(id).get()
            repair = doc.to_dict() if doc.exists else None
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not repair:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Repair task '{id}' not found.")
        
    # 2. Guard: authority or assigned team only
    user_role = current_user.get("role")
    if user_role not in ["authority"] and repair.get("assignedTeamId") != current_user["uid"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Only the assigned repair team or an authority officer can add progress updates."
        )
        
    # 3. Create progress record
    progress_item = {
        "id": str(uuid.uuid4()),
        "updateText": payload.updateText,
        "status": payload.status or repair.get("status", "in_progress"),
        "imageUrl": payload.imageUrl,
        "updatedBy": current_user["uid"],
        "userName": current_user.get("displayName") or "Repair Crew",
        "createdAt": datetime.utcnow().isoformat()
    }
    
    progress = repair.get("progress", [])
    progress.append(progress_item)
    repair["progress"] = progress
    
    # Optionally update repair task status if a new valid status was provided
    if payload.status:
        repair["status"] = payload.status
        
    # 4. Save repair task
    if IS_MOCK_MODE:
        repairs_db.save_repair(id, repair)
    else:
        try:
            repairs_db.collection("repairs").document(id).set(repair)
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    # 5. Also sync to linked issue updates timeline
    issue_id = repair.get("issueId")
    if issue_id:
        issue = None
        if IS_MOCK_MODE:
            issue = issues_db.get_issue(issue_id)
        else:
            try:
                doc = issues_db.collection("issues").document(issue_id).get()
                issue = doc.to_dict() if doc.exists else None
            except Exception:
                pass
                
        if issue:
            updates = issue.get("updates", [])
            updates.append({
                "id": progress_item["id"],
                "updateText": f"Repair progress update: {payload.updateText}",
                "status": payload.status or issue.get("status", "in_progress"),
                "userId": current_user["uid"],
                "userName": current_user.get("displayName") or "Repair Crew",
                "createdAt": progress_item["createdAt"]
            })
            issue["updates"] = updates
            if payload.status:
                issue["repairStatus"] = payload.status
                if payload.status == "completed":
                    issue["status"] = "resolved"
                    issue["repairStatus"] = "completed"
                elif payload.status == "in_progress":
                    issue["status"] = "in_progress"
                    
            if IS_MOCK_MODE:
                issues_db.save_issue(issue_id, issue)
            else:
                try:
                    issues_db.collection("issues").document(issue_id).set(issue)
                except Exception:
                    pass
                    
    return progress_item

@router.get("/repairs/{id}/progress", response_model=List[Dict[str, Any]])
async def get_repair_progress(
    id: str,
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Retrieves the timeline progress updates for a repair task.
    """
    repairs_db = get_repairs_db()
    
    # Fetch repair
    repair = None
    if IS_MOCK_MODE:
        repair = repairs_db.get_repair(id)
    else:
        try:
            doc = repairs_db.collection("repairs").document(id).get()
            repair = doc.to_dict() if doc.exists else None
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
            
    if not repair:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Repair task '{id}' not found.")
        
    return repair.get("progress", [])


