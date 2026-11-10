from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.schemas.transcript import TranscriptOut, TranscriptSegmentOut, TranscriptSegmentUpdate
from app.core.deps import get_current_user

router = APIRouter(prefix="/transcripts", tags=["Transcripts"])

@router.get("/lecture/{lecture_id}", response_model=TranscriptOut)
def get_lecture_transcript(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")
        
    transcript = db.query(Transcript).filter(Transcript.lecture_id == lecture_id).first()
    if not transcript:
        raise HTTPException(status_code=404, detail="Transcript is not yet available for this lecture.")
        
    return transcript

@router.put("/segment/{segment_id}", response_model=TranscriptSegmentOut)
def update_transcript_segment(
    segment_id: int,
    update_in: TranscriptSegmentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    segment = db.query(TranscriptSegment).filter(TranscriptSegment.id == segment_id).first()
    if not segment:
        raise HTTPException(status_code=404, detail="Segment not found.")
        
    # Verify ownership through transcript -> lecture -> user
    transcript = db.query(Transcript).filter(Transcript.id == segment.transcript_id).first()
    if not transcript:
        raise HTTPException(status_code=404, detail="Transcript not found.")
        
    lecture = db.query(Lecture).filter(Lecture.id == transcript.lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=403, detail="Unauthorized access to this transcript.")
        
    segment.text = update_in.text.strip()
    db.commit()
    db.refresh(segment)
    
    # Reconstruct full_text
    all_segs = db.query(TranscriptSegment).filter(TranscriptSegment.transcript_id == transcript.id).order_by(TranscriptSegment.start_time).all()
    transcript.full_text = " ".join([s.text for s in all_segs])
    transcript.word_count = len(transcript.full_text.split())
    db.commit()

    return segment

@router.get("/lecture/{lecture_id}/download")
def download_transcript(
    lecture_id: int,
    format: str = "txt",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")
        
    transcript = db.query(Transcript).filter(Transcript.lecture_id == lecture_id).first()
    if not transcript:
        raise HTTPException(status_code=404, detail="Transcript not available.")
        
    segments = db.query(TranscriptSegment).filter(TranscriptSegment.transcript_id == transcript.id).order_by(TranscriptSegment.start_time).all()
    
    lines = [
        f"Smart Lecture Assistant — Lecture Transcript",
        f"Lecture Title: {lecture.title}",
        f"Subject: {lecture.subject}",
        f"Lecturer: {lecture.lecturer_name or 'Not specified'}",
        f"Date: {lecture.lecture_date or 'N/A'}",
        "=" * 60,
        ""
    ]
    
    for s in segments:
        m_start = int(s.start_time // 60)
        s_start = int(s.start_time % 60)
        m_end = int(s.end_time // 60)
        s_end = int(s.end_time % 60)
        time_tag = f"[{m_start:02d}:{s_start:02d} - {m_end:02d}:{s_end:02d}]"
        slide_tag = f" (Slide {s.slide_reference})" if s.slide_reference else ""
        lines.append(f"{time_tag} {s.speaker or 'Lecturer'}{slide_tag}:")
        lines.append(f"  {s.text}\n")
        
    text_content = "\n".join(lines)
    filename = f"{lecture.title.replace(' ', '_')}_transcript.txt"
    return Response(content=text_content, media_type="text/plain", headers={"Content-Disposition": f"attachment; filename={filename}"})
