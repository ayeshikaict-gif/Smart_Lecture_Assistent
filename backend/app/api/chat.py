import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.models.chat import ChatMessage, AssistantMessage
from app.models.activity import UserActivity
from app.schemas.chat import ChatMessageCreate, ChatMessageOut, ChatResponse
from app.core.deps import get_current_user
from app.services.rag_chat_service import rag_chat_service

router = APIRouter(prefix="/chat", tags=["AI Study Assistant"])


def _format_chat_msg(msg: ChatMessage) -> ChatMessageOut:
    return ChatMessageOut(
        id=msg.id,
        lecture_id=msg.lecture_id,
        role=msg.role,
        content=msg.content,
        citations=None,
        created_at=msg.created_at,
    )


def _format_assistant_msg(msg: AssistantMessage) -> ChatMessageOut:
    return ChatMessageOut(
        id=msg.id,
        lecture_id=None,
        role=msg.role,
        content=msg.content,
        citations=None,
        created_at=msg.created_at,
    )


# --- Simple General AI Study Assistant Endpoints (No lecture/recording required) ---

@router.post("/ask", response_model=ChatResponse)
def ask_general_assistant(
    query_in: ChatMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    question_text = query_in.content.strip()
    if not question_text:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    # 1. Save student's question
    user_msg = AssistantMessage(
        user_id=current_user.id,
        role="user",
        content=question_text,
    )
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)

    # 2. Gather recent conversation history
    prev_msgs = (
        db.query(AssistantMessage)
        .filter(AssistantMessage.user_id == current_user.id, AssistantMessage.id < user_msg.id)
        .order_by(AssistantMessage.created_at.desc())
        .limit(6)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in reversed(prev_msgs)]

    # 3. Generate direct answer
    result = rag_chat_service.answer_query(
        query=question_text,
        chat_history=history,
    )

    # 4. Save assistant answer
    asst_msg = AssistantMessage(
        user_id=current_user.id,
        role="assistant",
        content=result["answer"],
    )
    db.add(asst_msg)
    db.commit()
    db.refresh(asst_msg)

    return ChatResponse(
        user_message=_format_assistant_msg(user_msg),
        assistant_message=_format_assistant_msg(asst_msg),
    )


@router.get("/history", response_model=List[ChatMessageOut])
def get_general_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msgs = (
        db.query(AssistantMessage)
        .filter(AssistantMessage.user_id == current_user.id)
        .order_by(AssistantMessage.created_at.asc())
        .all()
    )
    return [_format_assistant_msg(m) for m in msgs]


@router.delete("/history")
def clear_general_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(AssistantMessage).filter(AssistantMessage.user_id == current_user.id).delete()
    db.commit()
    return {"message": "Chat history cleared successfully."}


# --- Lecture-Tab AI Study Assistant Endpoints ---

@router.post("/lecture/{lecture_id}", response_model=ChatResponse)
def ask_assistant(
    lecture_id: int,
    query_in: ChatMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    question_text = query_in.content.strip()
    if not question_text:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    # 1. Save user query
    user_msg = ChatMessage(
        lecture_id=lecture.id,
        user_id=current_user.id,
        role="user",
        content=question_text,
    )
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)

    # 2. Gather optional plain-text lecture context (no timestamps needed)
    segments = []
    transcript = db.query(Transcript).filter(Transcript.lecture_id == lecture.id).first()
    if transcript:
        db_segs = (
            db.query(TranscriptSegment)
            .filter(TranscriptSegment.transcript_id == transcript.id)
            .order_by(TranscriptSegment.start_time)
            .all()
        )
        for s in db_segs:
            segments.append({"text": s.text})

    slide_pages = []
    if lecture.slide_extracted_text:
        try:
            slide_pages = json.loads(lecture.slide_extracted_text)
        except Exception:
            pass

    # Gather recent chat history
    prev_msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.lecture_id == lecture.id, ChatMessage.id < user_msg.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(6)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in reversed(prev_msgs)]

    # 3. Call AI assistant service
    rag_result = rag_chat_service.answer_query(
        query=question_text,
        lecture_title=lecture.title,
        subject=lecture.subject,
        segments=segments,
        slide_pages=slide_pages,
        chat_history=history,
    )

    # 4. Save assistant response (no audio/timestamp citations)
    asst_msg = ChatMessage(
        lecture_id=lecture.id,
        user_id=current_user.id,
        role="assistant",
        content=rag_result["answer"],
        citations=None,
    )
    db.add(asst_msg)
    db.commit()
    db.refresh(asst_msg)

    # Activity log
    act = UserActivity(
        user_id=current_user.id,
        lecture_id=lecture.id,
        action_type="chat_query",
        description=f"Asked AI Study Assistant a question.",
    )
    db.add(act)
    db.commit()

    return ChatResponse(
        user_message=_format_chat_msg(user_msg),
        assistant_message=_format_chat_msg(asst_msg),
    )


@router.get("/lecture/{lecture_id}/history", response_model=List[ChatMessageOut])
def get_chat_history(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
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
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    db.query(ChatMessage).filter(ChatMessage.lecture_id == lecture_id).delete()
    db.commit()
    return {"message": "Chat history cleared successfully."}
