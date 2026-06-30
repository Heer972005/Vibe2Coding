from fastapi.testclient import TestClient
from app.main import app
from app.db import get_db, get_issues_db

client = TestClient(app)

def _setup_test_data():
    issues_db = get_issues_db()
    
    # Clear current state
    for issue_id in list(issues_db._load().keys()):
        issues_db.delete_issue(issue_id)

    # Seed a few issues to test the calculations
    # Issue 1: critical pothole
    issues_db.save_issue("test-issue-pred-1", {
        "id": "test-issue-pred-1",
        "title": "Critical Pothole",
        "category": "pothole",
        "severity": "critical",
        "status": "reported",
        "reportedAt": "2026-06-25T12:00:00",
        "location": {"lat": 12.9716, "lng": 77.5946, "address": "Koramangala"}
    })
    # Issue 2: critical pothole nearby to form a hotspot
    issues_db.save_issue("test-issue-pred-2", {
        "id": "test-issue-pred-2",
        "title": "Road damage near Koramangala",
        "category": "pothole",
        "severity": "critical",
        "status": "reported",
        "reportedAt": "2026-06-26T12:00:00",
        "location": {"lat": 12.9718, "lng": 77.5948, "address": "Koramangala"}
    })

def test_predictive_endpoints():
    _setup_test_data()

    headers_citizen = {"Authorization": "Bearer mock-token:citizen-uid"}
    headers_authority = {"Authorization": "Bearer mock-token:authority-uid"}

    # Test Role Guards: Citizen should get 403 Forbidden
    for endpoint in ["hotspots", "trends", "simulate"]:
        res = client.get(f"/api/predictive/{endpoint}", headers=headers_citizen)
        assert res.status_code == 403

    # Test GET /api/predictive/hotspots
    res = client.get("/api/predictive/hotspots", headers=headers_authority)
    assert res.status_code == 200
    data = res.json()
    assert "hotspots" in data
    assert "confidence" in data
    assert "reasoning" in data
    # Should find at least one hotspot due to seeding + synthetic generator padding
    assert len(data["hotspots"]) > 0
    assert data["hotspots"][0]["category"] == "pothole"

    # Test GET /api/predictive/trends
    res = client.get("/api/predictive/trends", headers=headers_authority)
    assert res.status_code == 200
    data = res.json()
    assert "seasonalPatterns" in data
    assert "risingCategories" in data
    assert "estimatedWorkload" in data
    assert "highestRiskZone" in data

    # Test GET /api/predictive/simulate
    res = client.get(
        "/api/predictive/simulate?addedTeams=2&budgetIncrease=20&priorityStrategy=severity_first&participationBoost=10&verificationBoost=15",
        headers=headers_authority
    )
    assert res.status_code == 200
    data = res.json()
    assert "baseline" in data
    assert "simulated" in data
    assert "impact" in data
    # Ensure simulation actually produced expected keys
    assert "resolutionTimeHours" in data["simulated"]
    assert "backlogIssues" in data["simulated"]
    assert "backlogReductionPercent" in data["impact"]

if __name__ == "__main__":
    print("Running Predictive Analytics & Simulation Integration Tests...")
    test_predictive_endpoints()
    print("All Predictive Analytics & Simulation tests completed successfully!")
