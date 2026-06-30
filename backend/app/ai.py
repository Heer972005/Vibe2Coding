from fastapi import APIRouter, UploadFile, File, HTTPException, status
from pydantic import BaseModel
from app.services.ai_service import analyze_image, analyze_voice_transcript

router = APIRouter(prefix="/api/ai", tags=["AI"])

class VoiceAnalysisRequest(BaseModel):
    transcript: str

@router.post("/analyze")
async def analyze_civic_issue(image: UploadFile = File(...)):
    # Validate file type
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid image."
        )
    
    try:
        # Read image bytes
        image_bytes = await image.read()
        
        # Analyze image using the ai_service
        result = analyze_image(
            image_bytes=image_bytes,
            mime_type=image.content_type,
            filename=image.filename
        )
        
        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Image analysis failed: {str(e)}"
        )

@router.post("/analyze-voice")
async def analyze_voice(request: VoiceAnalysisRequest):
    if not request.transcript.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Transcript cannot be empty."
        )
    try:
        result = analyze_voice_transcript(request.transcript)
        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Voice analysis failed: {str(e)}"
        )
