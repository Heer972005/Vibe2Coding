from fastapi.testclient import TestClient
from app.main import app
from app.db import get_db, get_issues_db, get_repairs_db

client = TestClient(app)

def _clear_test_state():
    """Wipe issues and repairs stores before each test run to ensure isolation."""
    issues_db = get_issues_db()
    repairs_db = get_repairs_db()
    # Clear all issues
    for issue_id in list(issues_db._load().keys()):
        issues_db.delete_issue(issue_id)
    # Clear all repairs
    for repair_id in list(repairs_db._load().keys()):
        repairs_db.delete_repair(repair_id)

def test_repairs_and_assignment_flow():
    _clear_test_state()

    # Setup test authorization headers
    headers_citizen = {"Authorization": "Bearer mock-token:citizen-uid"}
    headers_authority = {"Authorization": "Bearer mock-token:authority-uid"}

    # We will log in with repair-team-1, repair-team-2, repair-team-3
    headers_team1 = {"Authorization": "Bearer mock-token:repair-team-1"}
    headers_team2 = {"Authorization": "Bearer mock-token:repair-team-2"}
    headers_team3 = {"Authorization": "Bearer mock-token:repair-team-3"}
    
    # 1. Create 5 sample issues at different coordinates/categories to test matching
    issues = [
        # Issue 1: Pothole (near team 1)
        {
            "title": "Large Pothole near Center",
            "description": "A very large pothole that blocks traffic.",
            "category": "pothole", # Matches team 1
            "severity": "medium",
            "location": {"address": "Center Street", "lat": 12.9716, "lng": 77.5946}
        },
        # Issue 2: Streetlight Failure (near team 2)
        {
            "title": "Streetlight failure near Beta",
            "description": "Entire street is dark.",
            "category": "streetlight_failure", # Matches team 2
            "severity": "high",
            "location": {"address": "South Avenue", "lat": 12.9610, "lng": 77.5840}
        },
        # Issue 3: Garbage Pile (near team 3)
        {
            "title": "Garbage dump accumulation",
            "description": "Garbage piles near market.",
            "category": "garbage", # Matches team 3
            "severity": "low",
            "location": {"address": "North Bypass", "lat": 12.9820, "lng": 77.6050}
        },
        # Issue 4: Damaged Road (Matches team 1 category, but let's see)
        {
            "title": "Severely damaged road surface",
            "description": "Cars are getting damaged.",
            "category": "damaged_road", # Matches team 1
            "severity": "critical",
            "location": {"address": "Highway 45", "lat": 12.9900, "lng": 77.6100}
        },
        # Issue 5: Water Leakage (Matches team 3)
        {
            "title": "Water pipeline burst",
            "description": "Clean drinking water wasted on road.",
            "category": "water_leakage", # Matches team 3
            "severity": "critical",
            "location": {"address": "Pipeline Lane", "lat": 12.9550, "lng": 77.5750}
        }
    ]
    
    created_issue_ids = []
    for idx, iss in enumerate(issues):
        res = client.post("/api/issues", json=iss, headers=headers_citizen)
        assert res.status_code == 201, f"Failed to create issue {idx + 1}"
        created_issue_ids.append(res.json()["id"])
        
    print(f"\n--- Created 5 Test Issues successfully ---")
    
    # 2. Manual Assignment
    # Authority assigns Issue 1 manually to repair-team-1
    res_assign_1 = client.post(
        f"/api/issues/{created_issue_ids[0]}/assign",
        json={"assignedTeamId": "repair-team-1"},
        headers=headers_authority
    )
    assert res_assign_1.status_code == 200
    res_data_1 = res_assign_1.json()
    assert res_data_1["issue"]["status"] == "assigned"
    assert res_data_1["issue"]["assignedTeamId"] == "repair-team-1"
    repair_id_1 = res_data_1["repair"]["id"]
    print(f"Manual Assignment: Assigned Issue 1 to repair-team-1 (Repair ID: {repair_id_1})")
    
    # 3. Auto Assignment calculations demonstration
    # Let's auto-assign Issue 2.
    # Issue 2 is streetlight_failure (matches team 2 expertise) and near team 2 location.
    res_assign_2 = client.post(
        f"/api/issues/{created_issue_ids[1]}/assign",
        json={}, # Empty payload triggers auto-assignment
        headers=headers_authority
    )
    assert res_assign_2.status_code == 200
    res_data_2 = res_assign_2.json()
    # Team 2 should be assigned because streetlight_failure matches their skills and they are closest.
    assert res_data_2["issue"]["assignedTeamId"] == "repair-team-2"
    repair_id_2 = res_data_2["repair"]["id"]
    print(f"Auto Assignment: Assigned Issue 2 to best crew {res_data_2['issue']['assignedTeamId']} (Repair ID: {repair_id_2})")
    
    # Let's auto-assign Issue 3. Matches team 3 ("garbage").
    res_assign_3 = client.post(
        f"/api/issues/{created_issue_ids[2]}/assign",
        json={},
        headers=headers_authority
    )
    assert res_assign_3.status_code == 200
    res_data_3 = res_assign_3.json()
    assert res_data_3["issue"]["assignedTeamId"] == "repair-team-3"
    repair_id_3 = res_data_3["repair"]["id"]
    print(f"Auto Assignment: Assigned Issue 3 to best crew {res_data_3['issue']['assignedTeamId']} (Repair ID: {repair_id_3})")
    
    # 4. Accept Flow
    # Team 1 accepts Issue 1
    res_accept_1 = client.post(f"/api/repairs/{repair_id_1}/accept", headers=headers_team1)
    assert res_accept_1.status_code == 200
    assert res_accept_1.json()["status"] == "accepted"
    print(f"Accept Flow: Team 1 accepted Repair {repair_id_1}")
    
    # Check that Team 1 workload increased to 1
    db = get_db()
    team1_profile = db.get_user("repair-team-1")
    assert team1_profile["currentWorkload"] == 1
    print(f"Workload Verification: repair-team-1 workload is {team1_profile['currentWorkload']}")
    
    # 5. Reject Flow
    # Team 2 rejects Issue 2
    res_reject_2 = client.post(f"/api/repairs/{repair_id_2}/reject", headers=headers_team2)
    assert res_reject_2.status_code == 200
    assert res_reject_2.json()["status"] == "rejected"
    print(f"Reject Flow: Team 2 rejected Repair {repair_id_2}")
    
    # Verify that Issue 2 is returned to reported status
    res_issue_2 = client.get(f"/api/issues/{created_issue_ids[1]}")
    assert res_issue_2.status_code == 200
    assert res_issue_2.json()["status"] == "reported"
    assert res_issue_2.json()["assignedTeamId"] is None
    print(f"Reject Verification: Issue 2 status reset to 'reported'")
    
    # 6. Complete Flow
    # Team 1 starts Repair 1
    res_start_1 = client.post(
        f"/api/repairs/{repair_id_1}/start",
        json={"beforeImage": "http://mock-paths.com/before.jpg"},
        headers=headers_team1
    )
    assert res_start_1.status_code == 200
    assert res_start_1.json()["status"] == "in_progress"
    assert res_start_1.json()["beforeImage"] == "http://mock-paths.com/before.jpg"
    print(f"Repair Start: Team 1 started Repair {repair_id_1} with before image")
    
    # Team 1 completes Repair 1
    res_complete_1 = client.post(
        f"/api/repairs/{repair_id_1}/complete",
        json={
            "afterImage": "http://mock-paths.com/after.jpg",
            "notes": "Pothole filled with concrete."
        },
        headers=headers_team1
    )
    assert res_complete_1.status_code == 200
    assert res_complete_1.json()["status"] == "completed"
    assert res_complete_1.json()["afterImage"] == "http://mock-paths.com/after.jpg"
    print(f"Repair Complete: Team 1 completed Repair {repair_id_1} with after image")
    
    # Verify team workload is decremented back to 0
    team1_profile = db.get_user("repair-team-1")
    assert team1_profile["currentWorkload"] == 0
    print(f"Workload Verification: Team 1 workload is back to {team1_profile['currentWorkload']}")
    
    # Verify issue is resolved
    res_issue_1 = client.get(f"/api/issues/{created_issue_ids[0]}")
    assert res_issue_1.status_code == 200
    assert res_issue_1.json()["status"] == "resolved"
    assert "Pothole filled with concrete." in res_issue_1.json()["updates"][-1]["updateText"]
    print(f"Complete Verification: Issue 1 status set to 'resolved'")
    
    # 7. List Tasks
    res_tasks = client.get("/api/repair-tasks", headers=headers_team3)
    assert res_tasks.status_code == 200
    tasks = res_tasks.json()
    assert len(tasks) == 1
    assert tasks[0]["repair"]["id"] == repair_id_3
    assert tasks[0]["issue"]["title"] == "Garbage dump accumulation"
    print(f"List Tasks: repair-team-3 task query returned {len(tasks)} task(s)")

    # 8. AI Verification Flow
    # Unauthorized citizen user should be blocked (403)
    res_verify_unauth = client.post(
        f"/api/repairs/{repair_id_1}/verify",
        headers=headers_citizen
    )
    assert res_verify_unauth.status_code == 403

    # Authorized crew user should succeed (200)
    res_verify = client.post(
        f"/api/repairs/{repair_id_1}/verify",
        headers=headers_team1
    )
    assert res_verify.status_code == 200
    verify_data = res_verify.json()
    assert "status" in verify_data
    assert "feedback" in verify_data
    assert "confidence" in verify_data
    assert verify_data["status"] == "fixed"
    print(f"AI Verification API: Completed with status '{verify_data['status']}'")

    # Verify field updates on repair task object
    res_get_repair = client.get(f"/api/repairs/{repair_id_1}", headers=headers_team1)
    assert res_get_repair.status_code == 200
    repair_obj = res_get_repair.json()
    assert "verificationResult" in repair_obj
    assert repair_obj["verificationResult"]["status"] == "fixed"

    # Verify field sync on issue object
    res_get_issue = client.get(f"/api/issues/{created_issue_ids[0]}")
    assert res_get_issue.status_code == 200
    issue_obj = res_get_issue.json()
    assert "verificationResult" in issue_obj
    assert issue_obj["verificationResult"]["status"] == "fixed"
    print("AI Verification Sync: Verified on issue and repair stores.")

if __name__ == "__main__":
    print("Running Repairs & Assignment Integration Tests...")
    test_repairs_and_assignment_flow()
    print("All Repairs & Assignment tests completed successfully!")
