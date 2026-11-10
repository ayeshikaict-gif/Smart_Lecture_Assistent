import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.models.chat import ChatMessage
from app.models.activity import UserActivity
from app.schemas.chat import ChatMessageCreate, ChatMessageOut, ChatResponse, CitationItem
from app.core.deps import get_current_user
from app.services.rag_chat_service import rag_chat_service

router = APIRouter(prefix="/chat", tags=["AI Study Assistant"])

def _format_chat_msg(msg: ChatMessage) -> ChatMessageOut:
    citations_list = None
    if msg.citations:
        try:
            parsed = json.loads(msg.citations)
            citations_list = [CitationItem(**c) for c in parsed]
        except Exception:
            citations_list = None
            
    return ChatMessageOut(
        id=msg.id,
        lecture_id=msg.lecture_id,
        role=msg.role,
        content=msg.content,
        citations=citations_list,
        created_at=msg.created_at
    )

@router.post("/lecture/{lecture_id}", response_model=ChatResponse)
def ask_assistant(
    lecture_id: int,
    query_in: ChatMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    # 1. Save user query
    user_msg = ChatMessage(
        lecture_id=lecture.id,
        user_id=current_user.id,
        role="user",
        content=query_in.content.strip()
    )
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)

    # 2. Gather lecture context (transcript segments + slide pages)
    segments = []
    transcript = db.query(Transcript).filter(Transcript.lecture_id == lecture.id).first()
    if transcript:
        db_segs = db.query(TranscriptSegment).filter(TranscriptSegment.transcript_id == transcript.id).order_by(TranscriptSegment.start_time).all()
        for s in db_segs:
            segments.append({
                "segment_index": s.segment_index,
                "start_time": s.start_time,
                "end_time": s.end_time,
                "speaker": s.speaker,
                "text": s.text,
                "slide_reference": s.slide_reference
            })

    slide_pages = []
    if lecture.slide_extracted_text:
        try:
            slide_pages = json.loads(lecture.slide_extracted_text)
        except Exception:
            pass

    # Gather recent chat history
    history = []
    prev_msgs = db.query(ChatMessage).filter(ChatMessage.lecture_id == lecture.id).order_by(ChatMessage.created_at.desc()).limit(6).all()
    for m in reversed(prev_msgs[:-1]): # exclude current
        history.append({"role": m.role, "content": m.content})

    # 3. Call RAG chat service
    rag_result = rag_chat_service.answer_query(
        query=query_in.content.strip(),
        lecture_title=lecture.title,
        subject=lecture.subject,
        segments=segments,
        slide_pages=slide_pages,
        chat_history=history
    )

    # 4. Save assistant response
    citations_json = json.dumps(rag_result.get("citations", [])) if rag_result.get("citations") else None
    asst_msg = ChatMessage(
        lecture_id=lecture.id,
        user_id=current_user.id,
        role="assistant",
        content=rag_result["answer"],
        citations=citations_json
    )
    db.add(asst_msg)
    db.commit()
    db.refresh(asst_msg)

    # Activity log
    act = UserActivity(user_id=current_user.id, lecture_id=lecture.id, action_type="chat_query", description=f"Asked AI Assistant about '{lecture.title}'.")
    db.add(act)
    db.commit()

    return ChatResponse(
        user_message=_format_chat_msg(user_msg),
        assistant_message=_format_chat_msg(asst_msg)
    )

@router.get("/lecture/{lecture_id}/history", response_model=List[ChatMessageOut])
def get_chat_history(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    msgs = db.query(ChatMessage).filter(ChatMessage.lecture_id == lecture_id).order_by(ChatMessage.created_at.asc()).all()
    return [_format_chat_msg(m) for m in msgs]

@router.delete("/lecture/{lecture_id}/history")
def clear_chat_history(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    db.query(ChatMessage).filter(ChatMessage.lecture_id == lecture_id).delete()
    db.commit()
    return {"message": "Chat history cleared successfully."}
