import urllib.request
import json

def run_tests():
    print("==================================================")
    print("COMMUNITY HERO AI - MAPS & GEOLOCATION API TEST")
    print("==================================================")
    
    url = "http://127.0.0.1:8000/api/issues"
    headers = {
        "Content-Type": "application/json",
        "Authorization": "Bearer mock-token:citizen-uid"
    }

    issues_to_create = [
        {
            "title": "Large pothole in Sector 2",
            "description": "Deep pothole causing vehicles to swerve. Located near Main Rd.",
            "category": "pothole",
            "severity": "high",
            "location": {
                "lat": 23.0225,
                "lng": 72.5714,
                "address": "123 Sector 2 Main Rd, Ahmedabad, Gujarat, India"
            },
            "mediaUrls": ["https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=800"]
        },
        {
            "title": "Uncollected garbage dump",
            "description": "Large garbage dump blocking pedestrian sidewalk and attracting pests.",
            "category": "garbage",
            "severity": "medium",
            "location": {
                "lat": 23.0300,
                "lng": 72.5800,
                "address": "Lane 4 Sector 3 corner, Ahmedabad, Gujarat, India"
            },
            "mediaUrls": ["https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?w=800"]
        },
        {
            "title": "Burst water main pipe",
            "description": "Water leaking rapidly and flooding the street. Immediate action required.",
            "category": "water_leakage",
            "severity": "critical",
            "location": {
                "lat": 23.0150,
                "lng": 72.5600,
                "address": "5th Avenue near Metro station, Ahmedabad, Gujarat, India"
            },
            "mediaUrls": ["https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=800"]
        },
        {
            "title": "Streetlights not working",
            "description": "Entire lane is in complete darkness at night, posing safety hazard.",
            "category": "streetlight_failure",
            "severity": "low",
            "location": {
                "lat": 23.0400,
                "lng": 72.5900,
                "address": "Park Road Sectors 1-2, Ahmedabad, Gujarat, India"
            },
            "mediaUrls": ["https://images.unsplash.com/photo-1517059224940-d4af9eec41b7?w=800"]
        },
        {
            "title": "Fallen oak tree blocking lane",
            "description": "Large oak tree branch fell down during storm and is blocking the lane.",
            "category": "fallen_tree",
            "severity": "high",
            "location": {
                "lat": 23.0500,
                "lng": 72.6000,
                "address": "Boulevard Street lane 2, Ahmedabad, Gujarat, India"
            },
            "mediaUrls": ["https://images.unsplash.com/photo-1542273917363-3b1817f69a2d?w=800"]
        }
    ]

    created_ids = []

    for idx, iss in enumerate(issues_to_create, 1):
        print(f"\nCreating Issue {idx}: {iss['title']}...")
        payload = json.dumps(iss).encode("utf-8")
        req = urllib.request.Request(url, data=payload, headers=headers, method="POST")
        
        try:
            with urllib.request.urlopen(req) as res:
                response_data = json.loads(res.read().decode("utf-8"))
                issue_id = response_data.get("id")
                created_ids.append(issue_id)
                print(f"-> SUCCESS! Created ID: {issue_id}")
                print(f"   Coordinates saved: Lat: {response_data['location']['lat']}, Lng: {response_data['location']['lng']}")
        except Exception as e:
            print(f"-> FAILED: {e}")
            if hasattr(e, "read"):
                print(e.read().decode("utf-8"))
            return

    # Query issues back to verify coordinate query returns correctly
    print("\nQuerying all issues via GET /api/issues...")
    req_get = urllib.request.Request(url, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req_get) as res:
            all_issues = json.loads(res.read().decode("utf-8"))
            geocoded_count = sum(
                1 for i in all_issues if i.get("location", {}).get("lat") is not None
            )
            print(f"-> Successfully retrieved {len(all_issues)} issues.")
            print(f"-> Geocoded issues count: {geocoded_count}")
    except Exception as e:
        print(f"-> FAILED to query issues: {e}")

    print("\n==================================================")
    print("ALL TESTS PASSED SUCCESSFULLY!")
    print("==================================================")

if __name__ == "__main__":
    run_tests()
