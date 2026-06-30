from fastapi.testclient import TestClient
from app.main import app
from app.db import get_issues_db

client = TestClient(app)

def test_community_verification_and_priority_engine():
    # 1. Create a sample issue by "citizen-uid"
    headers_citizen = {"Authorization": "Bearer mock-token:citizen-uid"}
    headers_authority = {"Authorization": "Bearer mock-token:authority-uid"}
    headers_repair = {"Authorization": "Bearer mock-token:repair-uid"}
    
    payload = {
        "title": "Broken street lamp near school",
        "description": "The street lamp at 5th St is completely broken and poses safety risks.",
        "category": "streetlight_failure",
        "severity": "medium", # severityWeight for medium = 50
        "location": {
            "address": "5th St, Block A",
            "lat": 12.9716,
            "lng": 77.5946
        },
        "mediaUrls": []
    }
    
    response = client.post("/api/issues", json=payload, headers=headers_citizen)
    assert response.status_code == 201
    issue = response.json()
    issue_id = issue["id"]
    
    # Assert initial scores
    # verificationScore = (0 * 5) + (0 * 2) = 0
    # priorityScore = (50 * 0.4) + (0 * 0.3) + (0 * 0.2) + (0 * 0.1) = 20.0
    assert issue["verificationScore"] == 0
    assert issue["priorityScore"] == 20.0
    assert issue["votes"] == 0
    
    # 2. Prevent owning user from supporting own issue
    response_own_support = client.post(f"/api/issues/{issue_id}/support", headers=headers_citizen)
    assert response_own_support.status_code == 400
    assert "cannot support your own" in response_own_support.json()["detail"]
    
    # 3. Add support from authority-uid
    response_support = client.post(f"/api/issues/{issue_id}/support", headers=headers_authority)
    assert response_support.status_code == 200
    issue_updated = response_support.json()
    
    # Assert updated scores
    # verificationScore = (1 * 5) + (0 * 2) = 5
    # citizenAffectedWeight = 1 * 10 = 10
    # hoursPendingWeight = min(0, 100) = 0
    # priorityScore = (50 * 0.4) + (5 * 0.3) + (10 * 0.2) + (0 * 0.1) = 20 + 1.5 + 2.0 + 0 = 23.5
    assert issue_updated["verificationScore"] == 5
    assert issue_updated["priorityScore"] == 23.5
    assert issue_updated["votes"] == 1
    assert "authority-uid" in issue_updated["supportedBy"]
    
    # 4. Prevent duplicate support
    response_dup_support = client.post(f"/api/issues/{issue_id}/support", headers=headers_authority)
    assert response_dup_support.status_code == 400
    assert "already supported" in response_dup_support.json()["detail"]
    
    # 5. Add support from repair-uid
    response_support_2 = client.post(f"/api/issues/{issue_id}/support", headers=headers_repair)
    assert response_support_2.status_code == 200
    issue_updated_2 = response_support_2.json()
    
    # Assert updated scores
    # verificationScore = (2 * 5) + (0 * 2) = 10
    # citizenAffectedWeight = 2 * 10 = 20
    # priorityScore = (50 * 0.4) + (10 * 0.3) + (20 * 0.2) + (0 * 0.1) = 20 + 3.0 + 4.0 + 0 = 27.0
    assert issue_updated_2["verificationScore"] == 10
    assert issue_updated_2["priorityScore"] == 27.0
    assert issue_updated_2["votes"] == 2
    
    # 6. Add comment
    comment_payload = {"content": "This is a dangerous street lamp failure."}
    response_comment = client.post(f"/api/issues/{issue_id}/comments", json=comment_payload, headers=headers_citizen)
    assert response_comment.status_code == 201
    comment = response_comment.json()
    assert comment["content"] == comment_payload["content"]
    assert comment["userId"] == "citizen-uid"
    assert comment["userName"] == "Test Citizen"
    
    # Get comments
    response_get_comments = client.get(f"/api/issues/{issue_id}/comments")
    assert response_get_comments.status_code == 200
    comments_list = response_get_comments.json()
    assert len(comments_list) == 1
    assert comments_list[0]["id"] == comment["id"]
    
    # 7. Add update (increases verification score)
    update_payload = {"updateText": "Repair crew has been dispatched to look at the street lamp.", "status": "in_progress"}
    response_update = client.post(f"/api/issues/{issue_id}/updates", json=update_payload, headers=headers_repair)
    assert response_update.status_code == 200
    issue_updated_3 = response_update.json()
    
    # Assert scores updated
    # verificationScore = (2 * 5) + (1 * 2) = 12
    # citizenAffectedWeight = 2 * 10 = 20
    # priorityScore = (50 * 0.4) + (12 * 0.3) + (20 * 0.2) + (0 * 0.1) = 20 + 3.6 + 4.0 + 0 = 27.6
    assert issue_updated_3["verificationScore"] == 12
    assert issue_updated_3["priorityScore"] == 27.6
    assert issue_updated_3["status"] == "in_progress"
    assert len(issue_updated_3["updates"]) == 1
    assert issue_updated_3["updates"][0]["updateText"] == update_payload["updateText"]
    
    # 8. Test persistence and refresh
    response_refresh = client.get(f"/api/issues/{issue_id}")
    assert response_refresh.status_code == 200
    issue_refreshed = response_refresh.json()
    assert issue_refreshed["verificationScore"] == 12
    assert issue_refreshed["priorityScore"] == 27.6
    assert issue_refreshed["votes"] == 2

    # 9. Test Remove Support
    response_remove_support = client.delete(f"/api/issues/{issue_id}/support", headers=headers_repair)
    assert response_remove_support.status_code == 200
    issue_removed = response_remove_support.json()
    
    # Assert scores updated
    # verificationScore = (1 * 5) + (1 * 2) = 7
    # citizenAffectedWeight = 1 * 10 = 10
    # priorityScore = (50 * 0.4) + (7 * 0.3) + (10 * 0.2) + (0 * 0.1) = 20 + 2.1 + 2.0 + 0 = 24.1
    assert issue_removed["verificationScore"] == 7
    assert issue_removed["priorityScore"] == 24.1
    assert issue_removed["votes"] == 1
    assert "repair-uid" not in issue_removed["supportedBy"]

def test_issue_deletion_rbac():
    # Setup headers
    headers_citizen1 = {"Authorization": "Bearer mock-token:citizen-uid"}
    headers_citizen2 = {"Authorization": "Bearer mock-token:other-citizen-uid"}
    headers_repair = {"Authorization": "Bearer mock-token:repair-uid"}
    headers_authority = {"Authorization": "Bearer mock-token:authority-uid"}

    # Register other-citizen-uid so it exists in mock DB
    reg_response = client.post("/api/auth/register", json={
        "email": "othercitizen@test.com",
        "displayName": "Other Citizen",
        "role": "citizen",
        "uid": "other-citizen-uid"
    })
    assert reg_response.status_code == 200

    # 1. Citizen 1 creates an issue
    payload = {
        "title": "Pothole to be deleted",
        "description": "Temp pothole for deletion testing.",
        "category": "pothole",
        "severity": "low",
        "location": {"address": "Temp Road", "lat": 12.9, "lng": 77.5}
    }
    response = client.post("/api/issues", json=payload, headers=headers_citizen1)
    assert response.status_code == 201
    issue_id = response.json()["id"]

    # 2. Repair Team tries to delete (should fail)
    response_del_repair = client.delete(f"/api/issues/{issue_id}", headers=headers_repair)
    assert response_del_repair.status_code == 403

    # 3. Citizen 2 tries to delete (should fail)
    response_del_cit2 = client.delete(f"/api/issues/{issue_id}", headers=headers_citizen2)
    assert response_del_cit2.status_code == 403

    # 4. Citizen 1 deletes own issue (should succeed)
    response_del_cit1 = client.delete(f"/api/issues/{issue_id}", headers=headers_citizen1)
    assert response_del_cit1.status_code == 200

    # 5. Citizen 1 creates another issue
    response_new = client.post("/api/issues", json=payload, headers=headers_citizen1)
    assert response_new.status_code == 201
    issue_id_new = response_new.json()["id"]

    # 6. Authority deletes the issue (should succeed)
    response_del_auth = client.delete(f"/api/issues/{issue_id_new}", headers=headers_authority)
    assert response_del_auth.status_code == 200

if __name__ == "__main__":
    print("Running verification and priority engine unit tests...")
    test_community_verification_and_priority_engine()
    test_issue_deletion_rbac()
    print("All verification, priority, and deletion RBAC tests passed successfully!")
