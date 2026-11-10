import json
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.schemas.note import SlideComparisonOut, SlideComparisonItem
from app.core.deps import get_current_user
from app.services.slide_integrator import slide_integrator

router = APIRouter(prefix="/comparison", tags=["Slide & Speech Integration"])

@router.get("/lecture/{lecture_id}", response_model=SlideComparisonOut)
def get_slide_speech_comparison(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    slide_pages = []
    if lecture.slide_extracted_text:
        try:
            slide_pages = json.loads(lecture.slide_extracted_text)
        except Exception:
            pass

    transcript = db.query(Transcript).filter(Transcript.lecture_id == lecture_id).first()
    transcript_segments = []
    if transcript:
        segments = db.query(TranscriptSegment).filter(TranscriptSegment.transcript_id == transcript.id).order_by(TranscriptSegment.start_time).all()
        for s in segments:
            transcript_segments.append({
                "segment_index": s.segment_index,
                "start_time": s.start_time,
                "end_time": s.end_time,
                "speaker": s.speaker,
                "text": s.text,
                "slide_reference": s.slide_reference
            })

    result = slide_integrator.integrate_slides_and_transcript(
        slide_pages=slide_pages,
        transcript_segments=transcript_segments,
        lecture_title=lecture.title
    )

    items = [SlideComparisonItem(**it) for it in result.get("items", [])]

    return SlideComparisonOut(
        lecture_id=lecture.id,
        title=f"Slide Content vs Spoken Explanation — {lecture.title}",
        items=items
    )
