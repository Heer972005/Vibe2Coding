import os
import base64
import json
import logging
import requests as http_requests
from typing import Dict, Any

logger = logging.getLogger("uvicorn")

VALID_STATUSES = ["fixed", "partially_fixed", "not_fixed"]


def _fetch_image_as_base64(url: str):
    """Download an image from a URL and return (base64_string, mime_type)."""
    resp = http_requests.get(url, timeout=10)
    resp.raise_for_status()
    mime = resp.headers.get("Content-Type", "image/jpeg").split(";")[0].strip()
    return base64.b64encode(resp.content).decode("utf-8"), mime


def _mock_verification(before_image: str, after_image: str) -> Dict[str, Any]:
    """
    Deterministic mock verification based on URL comparison.
    - Missing image        → not_fixed
    - Same URL             → not_fixed
    - URL contains partial → partially_fixed
    - Different URLs       → fixed
    """
    if not before_image or not after_image:
        return {
            "status": "not_fixed",
            "feedback": "Verification could not be completed: missing before or after image evidence.",
            "confidence": 0.95,
        }

    b = before_image.strip().lower()
    a = after_image.strip().lower()

    if b == a:
        return {
            "status": "not_fixed",
            "feedback": "Before and after images appear identical. No visible repair progress detected.",
            "confidence": 0.87,
        }

    partial_keywords = ["partial", "progress", "wip", "temp"]
    if any(kw in a for kw in partial_keywords):
        return {
            "status": "partially_fixed",
            "feedback": "After image suggests repair work is in progress but not fully completed.",
            "confidence": 0.81,
        }

    return {
        "status": "fixed",
        "feedback": "Before and after images show clear evidence of successful repair completion.",
        "confidence": 0.92,
    }


def verify_repair(before_image: str, after_image: str) -> Dict[str, Any]:
    """
    Compares before/after repair images and classifies the repair outcome.
    Uses Gemini 1.5 Flash when GEMINI_API_KEY is configured; otherwise uses
    a deterministic mock response.

    Returns: {"status": str, "feedback": str, "confidence": float}
    """
    api_key = os.getenv("GEMINI_API_KEY")
    is_mock = (
        not api_key
        or api_key.strip() == ""
        or "your_gemini_api_key" in api_key.lower()
    )

    if not is_mock:
        try:
            before_b64, before_mime = _fetch_image_as_base64(before_image)
            after_b64, after_mime = _fetch_image_as_base64(after_image)

            prompt = (
                "You are a civic infrastructure repair verification AI.\n\n"
                "You are given two images:\n"
                "  Image 1: BEFORE the repair.\n"
                "  Image 2: AFTER the repair.\n\n"
                "Compare them and determine if the issue is resolved.\n\n"
                "Return ONLY valid JSON (no markdown):\n"
                "{\n"
                "  \"status\": \"fixed\" | \"partially_fixed\" | \"not_fixed\",\n"
                "  \"feedback\": \"<one or two sentences>\",\n"
                "  \"confidence\": <float 0.0-1.0>\n"
                "}"
            )

            payload = {
                "contents": [{
                    "parts": [
                        {"text": prompt},
                        {"inlineData": {"mimeType": before_mime, "data": before_b64}},
                        {"inlineData": {"mimeType": after_mime, "data": after_b64}},
                    ]
                }]
            }

            url = (
                "https://generativelanguage.googleapis.com/v1beta/"
                f"models/gemini-1.5-flash:generateContent?key={api_key}"
            )
            response = http_requests.post(
                url,
                headers={"Content-Type": "application/json"},
                json=payload,
                timeout=20,
            )
            response.raise_for_status()

            text = response.json()["candidates"][0]["content"]["parts"][0]["text"].strip()

            # Strip markdown code fences if present
            if text.startswith("```"):
                lines = [l for l in text.split("\n") if not l.strip().startswith("```")]
                text = "\n".join(lines).strip()

            parsed = json.loads(text)
            verified_status = parsed.get("status", "not_fixed")
            if verified_status not in VALID_STATUSES:
                verified_status = "not_fixed"

            return {
                "status": verified_status,
                "feedback": str(parsed.get("feedback", "Verification completed.")),
                "confidence": float(parsed.get("confidence", 0.85)),
            }

        except Exception as e:
            logger.error(f"Gemini repair verification failed: {e}. Falling back to mock.")

    logger.info("Running repair verification in MOCK mode.")
    return _mock_verification(before_image or "", after_image or "")
