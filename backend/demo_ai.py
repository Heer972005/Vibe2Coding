import json
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def run_demo():
    print("==================================================")
    print("DEMONSTRATING AI-ASSISTED CIVIC REPORT ANALYSIS")
    print("==================================================")

    # We will simulate 3 sample images with filename cues to trigger
    # the deterministic mock analyzer responses.
    samples = [
        ("pothole.jpg", b"fake_pothole_image_data_bytes_12345", "image/jpeg"),
        ("garbage_pile.png", b"fake_garbage_image_data_bytes_12345", "image/png"),
        ("water_leakage.jpg", b"fake_water_leakage_image_data_bytes_12345", "image/jpeg")
    ]

    for filename, data, mime_type in samples:
        print(f"\n[IMAGE UPLOAD] File: {filename} ({mime_type})")
        print("Sending POST request to /api/ai/analyze ...")
        
        response = client.post(
            "/api/ai/analyze",
            files={"image": (filename, data, mime_type)}
        )
        
        print(f"HTTP Status: {response.status_code}")
        print("Response JSON:")
        print(json.dumps(response.json(), indent=2))
        print("-" * 50)

if __name__ == "__main__":
    run_demo()
