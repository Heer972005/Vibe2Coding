from fastapi.testclient import TestClient
from app.main import app
from app.db import get_db, get_issues_db, get_repairs_db
from datetime import datetime, timedelta

client = TestClient(app)

def _setup_test_data():
    issues_db = get_issues_db()
    repairs_db = get_repairs_db()
    db = get_db()

    # Clear current state
    for issue_id in list(issues_db._load().keys()):
        issues_db.delete_issue(issue_id)
    for repair_id in list(repairs_db._load().keys()):
        repairs_db.delete_repair(repair_id)

    # Seed issues
    issue1 = {
        "id": "test-issue-1",
        "title": "Broken Streetlight Main Road",
        "description": "The streetlight has been flickering and is now completely out.",
        "category": "streetlight_failure",
        "severity": "high",
        "status": "resolved",
        "reportedAt": (datetime.utcnow() - timedelta(days=2)).isoformat(),
        "reportedBy": "citizen-uid",
        "location": {"lat": 12.9716, "lng": 77.5946, "address": "123 Main St"},
        "priorityScore": 75,
        "repairStatus": "completed",
        "updates": [
            {
                "id": "up-1",
                "updateText": "Crew assigned.",
                "status": "assigned",
                "userName": "System",
                "createdAt": (datetime.utcnow() - timedelta(days=1)).isoformat()
            },
            {
                "id": "up-2",
                "updateText": "Repair done. Streetlight replaced.",
                "status": "resolved",
                "userName": "Alpha Repair Crew",
                "createdAt": (datetime.utcnow() - timedelta(hours=4)).isoformat()
            }
        ]
    }

    issue2 = {
        "id": "test-issue-2",
        "title": "Large Pothole causing traffic",
        "description": "Deep pothole right in the middle of the road.",
        "category": "pothole",
        "severity": "critical",
        "status": "in_progress",
        "reportedAt": (datetime.utcnow() - timedelta(days=1)).isoformat(),
        "reportedBy": "citizen-uid",
        "location": {"lat": 12.9616, "lng": 77.5846, "address": "456 Side Rd"},
        "priorityScore": 95,
        "repairStatus": "in_progress",
        "updates": []
    }

    issues_db.save_issue("test-issue-1", issue1)
    issues_db.save_issue("test-issue-2", issue2)

    # Seed repairs
    repair1 = {
        "id": "test-repair-1",
        "issueId": "test-issue-1",
        "assignedTeamId": "repair-team-1",
        "assignedAt": (datetime.utcnow() - timedelta(days=1)).isoformat(),
        "completedAt": (datetime.utcnow() - timedelta(hours=4)).isoformat(),
        "status": "completed",
        "beforeImage": "http://example.com/before.jpg",
        "afterImage": "http://example.com/after.jpg",
        "notes": "Replaced bulb",
        "verificationResult": {
            "status": "fixed",
            "feedback": "Fully resolved",
            "confidence": 0.95,
            "verifiedAt": datetime.utcnow().isoformat()
        }
    }

    repairs_db.save_repair("test-repair-1", repair1)


def test_analytics_endpoints():
    _setup_test_data()

    headers_citizen = {"Authorization": "Bearer mock-token:citizen-uid"}
    headers_authority = {"Authorization": "Bearer mock-token:authority-uid"}

    # Test Role Guards: Citizen should get 403 Forbidden
    for endpoint in ["overview", "issues", "repairs", "heatmap"]:
        res = client.get(f"/api/analytics/{endpoint}", headers=headers_citizen)
        assert res.status_code == 403

    # Test GET /api/analytics/overview
    res_overview = client.get("/api/analytics/overview", headers=headers_authority)
    assert res_overview.status_code == 200
    overview_data = res_overview.json()
    assert overview_data["totalIssues"] == 2
    assert overview_data["openIssues"] == 1  # test-issue-2 is in_progress
    assert overview_data["resolvedIssues"] == 1  # test-issue-1 is resolved/completed
    assert overview_data["criticalIssues"] == 1  # test-issue-2 is critical
    assert overview_data["activeRepairTeams"] > 0
    assert overview_data["verificationRate"] == 1.0  # 1 completed repair, verified
    assert overview_data["repairCompletionRate"] == 1.0  # 1 assigned, 1 completed

    # Test GET /api/analytics/issues
    res_issues = client.get("/api/analytics/issues", headers=headers_authority)
    assert res_issues.status_code == 200
    issues_data = res_issues.json()
    assert issues_data["byCategory"]["streetlight_failure"] == 1
    assert issues_data["byCategory"]["pothole"] == 1
    assert issues_data["bySeverity"]["high"] == 1
    assert issues_data["bySeverity"]["critical"] == 1
    assert len(issues_data["recentIssues"]) == 2
    assert len(issues_data["criticalIssuesList"]) == 1
    assert issues_data["criticalIssuesList"][0]["title"] == "Large Pothole causing traffic"

    # Test GET /api/analytics/repairs
    res_repairs = client.get("/api/analytics/repairs", headers=headers_authority)
    assert res_repairs.status_code == 200
    repairs_data = res_repairs.json()
    assert len(repairs_data["resolutionTrend"]) > 0
    assert len(repairs_data["repairTeamPerformance"]) > 0
    # Must contain Alpha Repair Crew (from repair-team-1)
    team_perf = [t for t in repairs_data["repairTeamPerformance"] if t["teamName"] == "Alpha Repair Crew"]
    assert len(team_perf) == 1
    assert team_perf[0]["completedRepairs"] == 1
    assert len(repairs_data["recentActivities"]) >= 3 # reported events + updates

    # Test GET /api/analytics/heatmap
    res_heatmap = client.get("/api/analytics/heatmap", headers=headers_authority)
    assert res_heatmap.status_code == 200
    heatmap_data = res_heatmap.json()
    assert len(heatmap_data) == 2
    assert "weight" in heatmap_data[0]
    assert "lat" in heatmap_data[0]
    assert "lng" in heatmap_data[0]

if __name__ == "__main__":
    print("Running Analytics Integration Tests...")
    test_analytics_endpoints()
    print("All Analytics integration tests passed successfully!")
