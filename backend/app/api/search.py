from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.models.note import Note
from app.schemas.stats import SearchResponse, SearchResultItem
from app.core.deps import get_current_user

router = APIRouter(prefix="/search", tags=["Search"])

@router.get("", response_model=SearchResponse)
def search_lecture_materials(
    q: str = Query(..., min_length=2, description="Search query across lectures, transcripts, and notes"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query_str = q.strip()
    like_pattern = f"%{query_str}%"
    results: List[SearchResultItem] = []

    # 1. Search in Lecture Titles & Descriptions
    lectures = db.query(Lecture).filter(
        Lecture.user_id == current_user.id,
        (Lecture.title.ilike(like_pattern) | Lecture.subject.ilike(like_pattern) | Lecture.description.ilike(like_pattern))
    ).all()
    
    for lec in lectures:
        results.append(SearchResultItem(
            result_type="lecture",
            lecture_id=lec.id,
            lecture_title=lec.title,
            subject=lec.subject,
            snippet=lec.description or f"Lecture in {lec.subject} by {lec.lecturer_name or 'Instructor'}",
            timestamp_seconds=None,
            timestamp_formatted=None,
            match_field="Title / Subject"
        ))

    # 2. Search in Transcripts with Timestamps
    segments = db.query(TranscriptSegment).join(Transcript).join(Lecture).filter(
        Lecture.user_id == current_user.id,
        TranscriptSegment.text.ilike(like_pattern)
    ).limit(20).all()

    for seg in segments:
        lec = seg.transcript.lecture
        m = int(seg.start_time // 60)
        s = int(seg.start_time % 60)
        t_fmt = f"{m:02d}:{s:02d}"
        
        # Highlight snippet
        txt = seg.text
        results.append(SearchResultItem(
            result_type="transcript",
            lecture_id=lec.id,
            lecture_title=lec.title,
            subject=lec.subject,
            snippet=txt,
            timestamp_seconds=seg.start_time,
            timestamp_formatted=t_fmt,
            match_field=f"Spoken Audio @ {t_fmt}"
        ))

    # 3. Search in AI Notes
    notes = db.query(Note).filter(
        Note.user_id == current_user.id,
        (Note.title.ilike(like_pattern) | Note.content_markdown.ilike(like_pattern))
    ).limit(15).all()

    for n in notes:
        lec = n.lecture
        results.append(SearchResultItem(
            result_type="note",
            lecture_id=lec.id,
            lecture_title=lec.title,
            subject=lec.subject,
            snippet=n.content_markdown[:220] + "...",
            timestamp_seconds=None,
            timestamp_formatted=None,
            match_field=f"Note: {n.title}"
        ))

    return SearchResponse(
        query=query_str,
        count=len(results),
        results=results
    )
