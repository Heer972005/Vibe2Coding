import os
import base64
import json
import logging
import requests
from typing import Optional

logger = logging.getLogger("uvicorn")

SUPPORTED_CATEGORIES = [
    "pothole",
    "garbage",
    "water_leakage",
    "streetlight_failure",
    "damaged_road",
    "fallen_tree",
    "public_hazard"
]

VALID_SEVERITIES = ["low", "medium", "high", "critical"]

def analyze_image(image_bytes: bytes, mime_type: str, filename: Optional[str] = None) -> dict:
    api_key = os.getenv("GEMINI_API_KEY")
    
    # Check if API key is present and not a default placeholder
    is_mock = not api_key or api_key.strip() == "" or "your_gemini_api_key" in api_key.lower()
    
    if not is_mock:
        try:
            # Base64 encode the image
            base64_image = base64.b64encode(image_bytes).decode("utf-8")
            
            prompt = (
                "Analyze this civic issue image.\n\n"
                "Return ONLY valid JSON:\n\n"
                "{\n"
                "\"title\":\"\",\n"
                "\"description\":\"\",\n"
                "\"category\":\"\",\n"
                "\"severity\":\"\",\n"
                "\"isSos\":false,\n"
                "\"confidence\":0\n"
                "}"
            )
            
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": prompt},
                            {
                                "inlineData": {
                                    "mimeType": mime_type,
                                    "data": base64_image
                                }
                            }
                        ]
                    }
                ]
            }
            
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
            headers = {"Content-Type": "application/json"}
            
            logger.info("Sending image analysis request to Gemini API...")
            response = requests.post(url, headers=headers, json=payload, timeout=15)
            response.raise_for_status()
            
            result = response.json()
            # Extract text from response
            text = result["candidates"][0]["content"]["parts"][0]["text"].strip()
            
            # Clean JSON markdown formatting if present
            if text.startswith("```"):
                # strip out ```json and ```
                lines = text.split("\n")
                if lines[0].startswith("```"):
                    lines = lines[1:]
                if lines[-1].startswith("```"):
                    lines = lines[:-1]
                text = "\n".join(lines).strip()
            
            parsed = json.loads(text)
            
            # Post-validation and sanitization
            category = parsed.get("category", "public_hazard")
            if category not in SUPPORTED_CATEGORIES:
                category = "public_hazard"
                
            severity = parsed.get("severity", "medium")
            if severity not in VALID_SEVERITIES:
                severity = "medium"
                
            return {
                "title": parsed.get("title", "Civic Issue Report"),
                "description": parsed.get("description", "A civic issue was identified and reported."),
                "category": category,
                "severity": severity,
                "isSos": bool(parsed.get("isSos", False)),
                "confidence": float(parsed.get("confidence", 0.90))
            }
            
        except Exception as e:
            logger.error(f"Gemini API request failed: {e}. Falling back to MOCK mode.")
            is_mock = True

    if is_mock:
        logger.info("Running image analysis in MOCK mode...")
        # Check filename for deterministic mock response selection
        fn_lower = filename.lower() if filename else ""
        if "pothole" in fn_lower:
            return {
                "title": "Large pothole on road",
                "description": "Large pothole affecting traffic.",
                "category": "pothole",
                "severity": "high",
                "isSos": False,
                "confidence": 0.93
            }
        elif "garbage" in fn_lower or "trash" in fn_lower:
            return {
                "title": "Garbage accumulation",
                "description": "Garbage pile requiring cleanup.",
                "category": "garbage",
                "severity": "medium",
                "isSos": False,
                "confidence": 0.88
            }
        elif "water" in fn_lower or "leak" in fn_lower:
            return {
                "title": "Burst water main pipe",
                "description": "Water leaking rapidly and flooding the street.",
                "category": "water_leakage",
                "severity": "critical",
                "isSos": True,
                "confidence": 0.95
            }
        elif "light" in fn_lower or "dark" in fn_lower:
            return {
                "title": "Streetlight not working",
                "description": "Streetlight failure causing dark and unsafe conditions.",
                "category": "streetlight_failure",
                "severity": "low",
                "isSos": False,
                "confidence": 0.89
            }
        elif "tree" in fn_lower or "branch" in fn_lower:
            return {
                "title": "Fallen tree blocking lane",
                "description": "A fallen tree or branch is blocking traffic on the road.",
                "category": "fallen_tree",
                "severity": "high",
                "isSos": False,
                "confidence": 0.91
            }
        elif "road" in fn_lower or "crack" in fn_lower:
            return {
                "title": "Damaged road surface",
                "description": "Road surface is cracked and uneven, causing safety issues.",
                "category": "damaged_road",
                "severity": "medium",
                "isSos": False,
                "confidence": 0.86
            }
        else:
            # Default fallback mock response (Pothole as standard fallback)
            return {
                "title": "Large pothole on road",
                "description": "Large pothole affecting traffic.",
                "category": "pothole",
                "severity": "high",
                "isSos": False,
                "confidence": 0.93
            }

def analyze_voice_transcript(transcript: str) -> dict:
    api_key = os.getenv("GEMINI_API_KEY")
    
    is_mock = not api_key or api_key.strip() == "" or "your_gemini_api_key" in api_key.lower()
    
    if not is_mock:
        try:
            prompt = (
                f"Analyze the following user's voice transcript reporting a civic issue:\n\n"
                f"\"{transcript}\"\n\n"
                "Return ONLY valid JSON:\n\n"
                "{\n"
                "\"title\":\"\",\n"
                "\"description\":\"\",\n"
                "\"category\":\"\",\n"
                "\"severity\":\"\",\n"
                "\"isSos\":false,\n"
                "\"confidence\":0\n"
                "}\n\n"
                "Valid categories: pothole, garbage, water_leakage, streetlight_failure, damaged_road, fallen_tree, public_hazard.\n"
                "Valid severities: low, medium, high, critical."
            )
            
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": prompt}
                        ]
                    }
                ]
            }
            
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
            headers = {"Content-Type": "application/json"}
            
            logger.info("Sending voice transcript analysis request to Gemini API...")
            response = requests.post(url, headers=headers, json=payload, timeout=15)
            response.raise_for_status()
            
            result = response.json()
            text = result["candidates"][0]["content"]["parts"][0]["text"].strip()
            
            if text.startswith("```"):
                lines = text.split("\n")
                if lines[0].startswith("```"):
                    lines = lines[1:]
                if lines[-1].startswith("```"):
                    lines = lines[:-1]
                text = "\n".join(lines).strip()
            
            parsed = json.loads(text)
            
            category = parsed.get("category", "public_hazard")
            if category not in SUPPORTED_CATEGORIES:
                category = "public_hazard"
                
            severity = parsed.get("severity", "medium")
            if severity not in VALID_SEVERITIES:
                severity = "medium"
                
            return {
                "title": parsed.get("title", "Voice Issue Report"),
                "description": parsed.get("description", transcript),
                "category": category,
                "severity": severity,
                "isSos": bool(parsed.get("isSos", False)),
                "confidence": float(parsed.get("confidence", 0.90))
            }
            
        except Exception as e:
            logger.error(f"Gemini voice analysis failed: {e}. Falling back to MOCK mode.")
            is_mock = True

    if is_mock:
        logger.info("Running voice transcript analysis in MOCK mode...")
        text_lower = transcript.lower()
        
        if "pothole" in text_lower or "pit" in text_lower or "hole" in text_lower:
            return {
                "title": "Road Pothole reported by voice",
                "description": transcript,
                "category": "pothole",
                "severity": "high",
                "isSos": False,
                "confidence": 0.92
            }
        elif "garbage" in text_lower or "trash" in text_lower or "waste" in text_lower or "dump" in text_lower:
            return {
                "title": "Garbage accumulation reported by voice",
                "description": transcript,
                "category": "garbage",
                "severity": "medium",
                "isSos": False,
                "confidence": 0.89
            }
        elif "water" in text_lower or "leak" in text_lower or "pipe" in text_lower or "flood" in text_lower:
            return {
                "title": "Water leakage reported by voice",
                "description": transcript,
                "category": "water_leakage",
                "severity": "critical",
                "isSos": True,
                "confidence": 0.94
            }
        elif "light" in text_lower or "dark" in text_lower or "bulb" in text_lower or "street" in text_lower:
            return {
                "title": "Streetlight failure reported by voice",
                "description": transcript,
                "category": "streetlight_failure",
                "severity": "low",
                "isSos": False,
                "confidence": 0.88
            }
        elif "tree" in text_lower or "branch" in text_lower or "fall" in text_lower:
            return {
                "title": "Fallen tree block reported by voice",
                "description": transcript,
                "category": "fallen_tree",
                "severity": "high",
                "isSos": False,
                "confidence": 0.90
            }
        elif "road" in text_lower or "crack" in text_lower or "damage" in text_lower:
            return {
                "title": "Damaged road reported by voice",
                "description": transcript,
                "category": "damaged_road",
                "severity": "medium",
                "isSos": False,
                "confidence": 0.87
            }
        else:
            return {
                "title": "Voice Civic Issue Report",
                "description": transcript,
                "category": "public_hazard",
                "severity": "medium",
                "isSos": False,
                "confidence": 0.85
            }
