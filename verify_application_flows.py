import requests
import json
import time

BASE_URL = "http://127.0.0.1:8000"

# Mock tokens
CITIZEN_TOKEN = "mock-token:citizen-uid"
AUTHORITY_TOKEN = "mock-token:authority-uid"
TEAM1_TOKEN = "mock-token:repair-team-1"
TEAM2_TOKEN = "mock-token:repair-team-2"
TEAM3_TOKEN = "mock-token:repair-team-3"

headers_citizen = {"Authorization": f"Bearer {CITIZEN_TOKEN}"}
headers_authority = {"Authorization": f"Bearer {AUTHORITY_TOKEN}"}
headers_team1 = {"Authorization": f"Bearer {TEAM1_TOKEN}"}
headers_team2 = {"Authorization": f"Bearer {TEAM2_TOKEN}"}
headers_team3 = {"Authorization": f"Bearer {TEAM3_TOKEN}"}

def verify_all():
    print("==================================================")
    print("STARTING FULL APPLICATION VERIFICATION...")
    print("==================================================")

    # 1. Health check
    res = requests.get(f"{BASE_URL}/health")
    assert res.status_code == 200, "Health check failed"
    print("[PASS] Backend Health Check")

    # 2. Authentication & RBAC Checks
    # Verify profiles
    res = requests.get(f"{BASE_URL}/api/me", headers=headers_citizen)
    assert res.status_code == 200
    assert res.json()["role"] == "citizen", "Citizen role mismatch"
    
    res = requests.get(f"{BASE_URL}/api/me", headers=headers_team1)
    assert res.status_code == 200
    assert res.json()["role"] == "repair_team", "Repair team role mismatch"
    
    res = requests.get(f"{BASE_URL}/api/me", headers=headers_authority)
    assert res.status_code == 200
    assert res.json()["role"] == "authority", "Authority role mismatch"
    print("[PASS] Authentication Role Verification")

    # Verify Route Protection & Role Guards
    res = requests.get(f"{BASE_URL}/api/admin-only", headers=headers_citizen)
    assert res.status_code == 403, "Citizen should be blocked from admin route"
    
    res = requests.get(f"{BASE_URL}/api/admin-only", headers=headers_team1)
    assert res.status_code == 403, "Repair team should be blocked from admin route"
    
    res = requests.get(f"{BASE_URL}/api/admin-only", headers=headers_authority)
    assert res.status_code == 200, "Authority should have access to admin route"
    print("[PASS] Role Guards & Route Protection")

    # Test Registration
    signup_email = f"test_citizen_{int(time.time())}@test.com"
    res = requests.post(f"{BASE_URL}/api/auth/register", json={
        "email": signup_email,
        "displayName": "New Registered Citizen",
        "role": "citizen"
    })
    assert res.status_code == 200, "Signup failed"
    new_token = res.json()["token"]
    
    res = requests.get(f"{BASE_URL}/api/me", headers={"Authorization": f"Bearer {new_token}"})
    assert res.status_code == 200
    assert res.json()["displayName"] == "New Registered Citizen"
    print("[PASS] User Registration and Token Retrieval")

    # 3. Issue Reporting Flow
    # Create Pothole Issue (near team 1)
    pothole_payload = {
        "title": "Severe pothole on Main St",
        "description": "Very large pothole, cars are swerving to avoid it. High safety hazard.",
        "category": "pothole",
        "severity": "medium",
        "location": {"address": "123 Main St", "lat": 12.9716, "lng": 77.5946}
    }
    res = requests.post(f"{BASE_URL}/api/issues", json=pothole_payload, headers=headers_citizen)
    assert res.status_code == 201, "Failed to report pothole"
    pothole_issue = res.json()
    pothole_id = pothole_issue["id"]
    assert pothole_issue["status"] == "reported"
    assert pothole_issue["votes"] == 0
    print("[PASS] Issue Reporting (Pothole)")

    # Create Streetlight Failure Issue (near team 2)
    streetlight_payload = {
        "title": "Broken streetlight at Junction",
        "description": "The streetlight is completely dead, intersection is pitch black at night.",
        "category": "streetlight_failure",
        "severity": "high",
        "location": {"address": "South Junction", "lat": 12.9610, "lng": 77.5840}
    }
    res = requests.post(f"{BASE_URL}/api/issues", json=streetlight_payload, headers=headers_citizen)
    assert res.status_code == 201, "Failed to report streetlight failure"
    streetlight_id = res.json()["id"]
    print("[PASS] Issue Reporting (Streetlight Failure)")

    # Create Garbage Accumulation Issue (near team 3)
    garbage_payload = {
        "title": "Uncollected garbage pile",
        "description": "Large garbage pile accumulating near the market gate. Emitting foul smell.",
        "category": "garbage",
        "severity": "low",
        "location": {"address": "Market Bypass", "lat": 12.9820, "lng": 77.6050}
    }
    res = requests.post(f"{BASE_URL}/api/issues", json=garbage_payload, headers=headers_citizen)
    assert res.status_code == 201, "Failed to report garbage accumulation"
    garbage_id = res.json()["id"]
    print("[PASS] Issue Reporting (Garbage Pile)")

    # 4. Community Verification (Votes, Comments, Scores)
    # Own support prevention
    res = requests.post(f"{BASE_URL}/api/issues/{pothole_id}/support", headers=headers_citizen)
    assert res.status_code == 400, "User should not be able to support own issue"
    
    # Other user support pothole
    res = requests.post(f"{BASE_URL}/api/issues/{pothole_id}/support", headers=headers_team2)
    assert res.status_code == 200
    res_updated = res.json()
    assert res_updated["votes"] == 1
    # verificationScore should be (1 support * 5) + (0 updates * 2) = 5
    assert res_updated["verificationScore"] == 5
    
    # Another support
    res = requests.post(f"{BASE_URL}/api/issues/{pothole_id}/support", headers=headers_team3)
    assert res.status_code == 200
    res_updated = res.json()
    assert res_updated["votes"] == 2
    assert res_updated["verificationScore"] == 10
    
    # Duplicate support prevention
    res = requests.post(f"{BASE_URL}/api/issues/{pothole_id}/support", headers=headers_team3)
    assert res.status_code == 400, "Duplicate support should fail"

    # Remove support check
    res = requests.delete(f"{BASE_URL}/api/issues/{pothole_id}/support", headers=headers_team3)
    assert res.status_code == 200
    assert res.json()["votes"] == 1
    assert res.json()["verificationScore"] == 5
    
    # Restore support
    res = requests.post(f"{BASE_URL}/api/issues/{pothole_id}/support", headers=headers_team3)
    assert res.status_code == 200
    print("[PASS] Community Support/Unsupport & Dynamic Scoring")

    # Comments
    res = requests.post(f"{BASE_URL}/api/issues/{pothole_id}/comments", json={
        "content": "This is dangerous for bike riders!"
    }, headers=headers_citizen)
    assert res.status_code == 201
    
    res = requests.get(f"{BASE_URL}/api/issues/{pothole_id}/comments")
    assert res.status_code == 200
    assert len(res.json()) >= 1
    assert res.json()[0]["content"] == "This is dangerous for bike riders!"
    print("[PASS] Comments Section")

    # 5. Smart Assignment Engine (Auto-assignment)
    # Pothole auto-assignment
    res = requests.post(f"{BASE_URL}/api/issues/{pothole_id}/assign", json={}, headers=headers_authority)
    assert res.status_code == 200
    pothole_assigned = res.json()
    print("DEBUG: Pothole assigned result:", json.dumps(pothole_assigned, indent=2))
    # Pothole category should match Alpha Crew (repair-team-1) or another crew
    assigned_team = pothole_assigned["issue"]["assignedTeamId"]
    assert assigned_team in ["repair-team-1", "repair-uid"], f"Unexpected assigned team: {assigned_team}"
    pothole_repair_id = pothole_assigned["repair"]["id"]
    print(f"[PASS] Smart Assignment: Pothole -> {assigned_team}")

    # Streetlight auto-assignment
    res = requests.post(f"{BASE_URL}/api/issues/{streetlight_id}/assign", json={}, headers=headers_authority)
    assert res.status_code == 200
    # Streetlight category should match Beta Crew (repair-team-2)
    assert res.json()["issue"]["assignedTeamId"] == "repair-team-2"
    print("[PASS] Smart Assignment: Streetlight -> Beta Crew")

    # Garbage auto-assignment
    res = requests.post(f"{BASE_URL}/api/issues/{garbage_id}/assign", json={}, headers=headers_authority)
    assert res.status_code == 200
    # Garbage category should match Gamma Crew (repair-team-3)
    assert res.json()["issue"]["assignedTeamId"] == "repair-team-3"
    print("[PASS] Smart Assignment: Garbage -> Gamma Crew")

    # 6. Repair Workflow & Workload Updates
    assigned_headers = headers_team1 if assigned_team == "repair-team-1" else {"Authorization": f"Bearer mock-token:{assigned_team}"}
    
    # Accept Repair
    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/accept", headers=assigned_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "accepted"
    
    # Check workload increased
    res = requests.get(f"{BASE_URL}/api/repair-teams", headers=headers_authority)
    assert res.status_code == 200
    teams_list = res.json()
    team_data = next(t for t in teams_list if t["uid"] == assigned_team)
    assert team_data["currentWorkload"] == 1, f"Expected workload to be 1, got {team_data['currentWorkload']}"
    
    # Reject/Reset Test
    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/reject", headers=assigned_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "rejected"
    # Check issue went back to reported
    res = requests.get(f"{BASE_URL}/api/issues/{pothole_id}")
    assert res.json()["status"] == "reported"
    assert res.json()["assignedTeamId"] is None
    # Check workload went back to 0
    res = requests.get(f"{BASE_URL}/api/repair-teams", headers=headers_authority)
    teams_list = res.json()
    team_data = next(t for t in teams_list if t["uid"] == assigned_team)
    assert team_data["currentWorkload"] == 0, f"Expected workload to be 0, got {team_data['currentWorkload']}"
    print("[PASS] Repair Rejection & Status Reset Flow")

    # Assign again for full workflow
    res = requests.post(f"{BASE_URL}/api/issues/{pothole_id}/assign", json={"assignedTeamId": assigned_team}, headers=headers_authority)
    pothole_repair_id = res.json()["repair"]["id"]
    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/accept", headers=assigned_headers)
    assert res.status_code == 200
    
    # Start repair with before image
    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/start", json={
        "beforeImage": "http://mockimages.com/before_pothole.jpg"
    }, headers=assigned_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "in_progress"
    assert res.json()["beforeImage"] == "http://mockimages.com/before_pothole.jpg"
    print("[PASS] Repair Start & Before Image Upload")

    # 7. Repair Progress Timeline Updates
    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/progress", json={
        "updateText": "Day 1: Dispatched crew to site and cordoned off safety zone.",
        "status": "in_progress",
        "imageUrl": "http://mockimages.com/progress_day1.jpg"
    }, headers=assigned_headers)
    assert res.status_code == 200
    
    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/progress", json={
        "updateText": "Day 2: Excavated damaged subgrade road surface.",
        "status": "in_progress",
        "imageUrl": "http://mockimages.com/progress_day2.jpg"
    }, headers=assigned_headers)
    assert res.status_code == 200

    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/progress", json={
        "updateText": "Day 3: Poured new asphalt and compacted surface.",
        "status": "in_progress",
        "imageUrl": "http://mockimages.com/progress_day3.jpg"
    }, headers=assigned_headers)
    assert res.status_code == 200

    # Verify timeline renders
    res = requests.get(f"{BASE_URL}/api/repairs/{pothole_repair_id}/progress", headers=headers_citizen)
    assert res.status_code == 200
    timeline = res.json()
    assert len(timeline) == 3
    assert timeline[0]["updateText"] == "Day 1: Dispatched crew to site and cordoned off safety zone."
    print("[PASS] Repair Progress Timeline Milestones & Photos")

    # Complete Repair with after image
    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/complete", json={
        "afterImage": "http://mockimages.com/after_pothole.jpg",
        "notes": "Pothole fully repaired and road reopened to traffic."
    }, headers=assigned_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "completed"
    assert res.json()["afterImage"] == "http://mockimages.com/after_pothole.jpg"

    # Check workload decremented
    res = requests.get(f"{BASE_URL}/api/repair-teams", headers=headers_authority)
    teams_list = res.json()
    team_data = next(t for t in teams_list if t["uid"] == assigned_team)
    assert team_data["currentWorkload"] == 0, f"Expected workload to be 0, got {team_data['currentWorkload']}"

    # Check issue resolved
    res = requests.get(f"{BASE_URL}/api/issues/{pothole_id}")
    assert res.json()["status"] == "resolved"
    print("[PASS] Repair Completion & After Image Upload")

    # 8. AI Repair Verification Flow
    res = requests.post(f"{BASE_URL}/api/repairs/{pothole_repair_id}/verify", headers=headers_authority)
    assert res.status_code == 200
    verify_res = res.json()
    assert verify_res["status"] == "fixed"
    assert verify_res["confidence"] > 0.8
    
    # Check field sync on repair
    res = requests.get(f"{BASE_URL}/api/repairs/{pothole_repair_id}", headers=assigned_headers)
    assert res.json()["verificationResult"]["status"] == "fixed"
    
    # Check field sync on issue
    res = requests.get(f"{BASE_URL}/api/issues/{pothole_id}")
    assert res.json()["verificationResult"]["status"] == "fixed"
    print("[PASS] AI Repair Verification & Document Synchronization")

    # 9. Gamification Engine (Points Verification)
    # Citizen: Report (+10) + Comment (+1) = 11 points (plus 10 for registration defaults etc)
    res = requests.get(f"{BASE_URL}/api/me", headers=headers_citizen)
    # Check that they have points
    print(f"Citizen reputation points: {res.json()['reputationPoints']}")
    assert res.json()["reputationPoints"] >= 11
    
    # Assigned Team: Support (+2 if they supported, but they might not have supported)
    # Let's verify points went up
    res = requests.get(f"{BASE_URL}/api/me", headers=assigned_headers)
    print(f"Assigned team reputation points: {res.json()['reputationPoints']}")
    assert res.json()["reputationPoints"] >= 25
    assert len(res.json()["badges"]) >= 1
    assert "Community Starter" in res.json()["badges"]
    print("[PASS] Gamification engine points and badges allocation")

    # 10. Authority Dashboard endpoints
    res = requests.get(f"{BASE_URL}/api/analytics/overview", headers=headers_authority)
    assert res.status_code == 200
    assert "totalIssues" in res.json()
    
    res = requests.get(f"{BASE_URL}/api/analytics/issues", headers=headers_authority)
    assert res.status_code == 200
    assert "byCategory" in res.json()
    
    res = requests.get(f"{BASE_URL}/api/analytics/repairs", headers=headers_authority)
    assert res.status_code == 200
    assert "repairTeamPerformance" in res.json()
    
    res = requests.get(f"{BASE_URL}/api/analytics/heatmap", headers=headers_authority)
    assert res.status_code == 200
    print("[PASS] Authority Dashboard Telemetry API")

    # 11. Digital Twin endpoints
    res = requests.get(f"{BASE_URL}/api/predictive/hotspots", headers=headers_authority)
    assert res.status_code == 200
    assert "hotspots" in res.json()
    print("[PASS] Digital Twin Geospatial Layers API")

    # 12. What-If Simulator endpoints
    res = requests.get(f"{BASE_URL}/api/predictive/simulate?addedTeams=2&budgetIncrease=15&priorityStrategy=severity_first&participationBoost=10", headers=headers_authority)
    assert res.status_code == 200
    sim_data = res.json()
    print("DEBUG: sim_data:", json.dumps(sim_data, indent=2))
    assert "baseline" in sim_data
    assert "simulated" in sim_data
    assert "impact" in sim_data
    print("[PASS] What-If Simulator Recalculation API")

    print("==================================================")
    print("ALL API FLOWS VERIFIED SUCCESSFULLY!")
    print("==================================================")

if __name__ == "__main__":
    verify_all()
