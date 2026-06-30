import os
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_ai_analyze_pothole_mock():
    file_content = b"fake image bytes"
    response = client.post(
        "/api/ai/analyze",
        files={"image": ("pothole.jpg", file_content, "image/jpeg")}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert "title" in data
    assert "description" in data
    assert "category" in data
    assert "severity" in data
    assert "isSos" in data
    assert "confidence" in data
    
    assert data["category"] == "pothole"
    assert data["severity"] == "high"
    assert data["isSos"] is False
    assert data["confidence"] == 0.93

def test_ai_analyze_garbage_mock():
    file_content = b"fake image bytes"
    response = client.post(
        "/api/ai/analyze",
        files={"image": ("garbage.png", file_content, "image/png")}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["category"] == "garbage"
    assert data["severity"] == "medium"
    assert data["confidence"] == 0.88

def test_ai_analyze_invalid_file_type():
    file_content = b"not an image text content"
    response = client.post(
        "/api/ai/analyze",
        files={"image": ("document.pdf", file_content, "application/pdf")}
    )
    assert response.status_code == 400

def test_ai_analyze_voice_pothole():
    response = client.post(
        "/api/ai/analyze-voice",
        json={"transcript": "There is a deep road pit and dangerous pothole near the school"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["category"] == "pothole"
    assert data["severity"] == "high"
    assert "pothole" in data["description"].lower()

def test_ai_analyze_voice_garbage():
    response = client.post(
        "/api/ai/analyze-voice",
        json={"transcript": "A huge pile of trash and smelly garbage is overflowing on the corner"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["category"] == "garbage"
    assert data["severity"] == "medium"
    assert "garbage" in data["description"].lower()

def test_ai_analyze_voice_invalid():
    response = client.post(
        "/api/ai/analyze-voice",
        json={"transcript": ""}
    )
    assert response.status_code == 400

if __name__ == "__main__":
    print("Running AI endpoint tests...")
    test_ai_analyze_pothole_mock()
    test_ai_analyze_garbage_mock()
    test_ai_analyze_invalid_file_type()
    test_ai_analyze_voice_pothole()
    test_ai_analyze_voice_garbage()
    test_ai_analyze_voice_invalid()
    print("All AI tests passed successfully!")
