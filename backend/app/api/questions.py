import json
import re
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript
from app.models.question import Question
from app.models.activity import UserActivity
from app.schemas.question import (
    QuestionGenerateRequest,
    QuestionOut,
    QuestionAnswerSubmit,
    QuestionAttemptById,
    QuestionResultOut,
)
from app.core.deps import get_current_user
from app.services.question_generator import question_generator
from app.services.export_service import export_service

router = APIRouter(prefix="/questions", tags=["AI Questions & Answers"])

def _format_question_out(q: Question) -> QuestionOut:
    options_list = None
    if q.options:
        try:
            options_list = json.loads(q.options)
        except Exception:
            options_list = [q.options]
            
    return QuestionOut(
        id=q.id,
        lecture_id=q.lecture_id,
        question_type=q.question_type,
        difficulty=q.difficulty,
        question=q.question,
        options=options_list,
        correct_answer=q.correct_answer,
        explanation=q.explanation,
        user_attempted_answer=q.user_attempted_answer,
        is_user_correct=q.is_user_correct,
        created_at=q.created_at
    )

@router.post("/generate/{lecture_id}", response_model=List[QuestionOut], status_code=status.HTTP_201_CREATED)
def generate_lecture_questions(
    lecture_id: int,
    req: QuestionGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    transcript = db.query(Transcript).filter(Transcript.lecture_id == lecture_id).first()
    transcript_text = transcript.full_text if transcript else ""
    slide_text = lecture.slide_extracted_text or ""

    if not transcript_text and not slide_text:
        raise HTTPException(status_code=400, detail="Cannot generate questions: lecture has no transcript or slides.")

    generated_raw = question_generator.generate_questions(
        lecture_title=lecture.title,
        subject=lecture.subject,
        transcript_text=transcript_text,
        slide_text=slide_text,
        question_type=req.question_type,
        count=req.count,
        difficulty=req.difficulty
    )

    created_questions = []
    for item in generated_raw:
        opts_json = json.dumps(item.get("options")) if item.get("options") else None
        q = Question(
            lecture_id=lecture.id,
            user_id=current_user.id,
            question_type=item.get("question_type", req.question_type),
            difficulty=item.get("difficulty", req.difficulty),
            question=item.get("question"),
            options=opts_json,
            correct_answer=item.get("correct_answer"),
            explanation=item.get("explanation")
        )
        db.add(q)
        db.commit()
        db.refresh(q)
        created_questions.append(_format_question_out(q))

    # Log activity
    act = UserActivity(user_id=current_user.id, lecture_id=lecture.id, action_type="questions_generated", description=f"Generated {len(created_questions)} {req.question_type} questions for '{lecture.title}'.")
    db.add(act)
    db.commit()

    return created_questions

@router.get("/lecture/{lecture_id}", response_model=List[QuestionOut])
def get_lecture_questions(
    lecture_id: int,
    question_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    query = db.query(Question).filter(Question.lecture_id == lecture_id)
    if question_type and question_type != "all":
        query = query.filter(Question.question_type == question_type)

    questions = query.order_by(Question.created_at.desc()).all()
    return [_format_question_out(q) for q in questions]

@router.get("/all", response_model=List[QuestionOut])
def get_all_user_questions(
    question_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(Question).filter(Question.user_id == current_user.id)
    if question_type and question_type != "all":
        query = query.filter(Question.question_type == question_type)
        
    questions = query.order_by(Question.created_at.desc()).all()
    return [_format_question_out(q) for q in questions]

def _evaluate_and_save_attempt(q: Question, submitted_answer: str, db: Session) -> QuestionResultOut:
    raw_user = (submitted_answer or "").strip()
    user_ans = raw_user.lower()
    correct_ans = (q.correct_answer or "").strip().lower()

    is_correct = False
    if not user_ans:
        is_correct = False
    elif q.question_type == "true_false":
        u_bool = "true" if user_ans.startswith("true") or user_ans == "t" else ("false" if user_ans.startswith("false") or user_ans == "f" else user_ans)
        c_bool = "true" if correct_ans.startswith("true") else ("false" if correct_ans.startswith("false") else correct_ans)
        is_correct = u_bool == c_bool
    elif q.question_type == "multiple_choice":
        u_letter_m = re.match(r"^([a-d])(?:[\)\.\:\s]|$)", user_ans)
        c_letter_m = re.match(r"^([a-d])(?:[\)\.\:\s]|$)", correct_ans)
        if user_ans == correct_ans:
            is_correct = True
        elif u_letter_m and c_letter_m and u_letter_m.group(1) == c_letter_m.group(1):
            is_correct = True
        else:
            u_body = re.sub(r"^[a-d][\)\.\:]\s*", "", user_ans).strip()
            c_body = re.sub(r"^[a-d][\)\.\:]\s*", "", correct_ans).strip()
            if u_body and c_body and (u_body == c_body or (len(u_body) > 10 and (u_body in c_body or c_body in u_body))):
                is_correct = True
    else:
        if user_ans == correct_ans or (len(user_ans) > 5 and user_ans in correct_ans):
            is_correct = True
        else:
            stop = {"the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "have", "has", "into", "about"}
            c_words = {w for w in re.findall(r"[a-z0-9]{4,}", correct_ans) if w not in stop}
            u_words = {w for w in re.findall(r"[a-z0-9]{4,}", user_ans) if w not in stop}
            if c_words and u_words:
                overlap = len(c_words & u_words) / min(len(c_words), 8)
                is_correct = overlap >= 0.35

    q.user_attempted_answer = raw_user
    q.is_user_correct = 1 if is_correct else 0
    db.commit()

    return QuestionResultOut(
        question_id=q.id,
        is_correct=is_correct,
        correct_answer=q.correct_answer,
        explanation=q.explanation,
    )


@router.post("/attempt", response_model=QuestionResultOut)
def attempt_question(
    submission: QuestionAnswerSubmit,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Question).filter(Question.id == submission.question_id, Question.user_id == current_user.id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")

    return _evaluate_and_save_attempt(q, submission.user_answer, db)


@router.post("/{question_id}/attempt", response_model=QuestionResultOut)
def attempt_question_by_id(
    question_id: int,
    submission: QuestionAttemptById,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Question).filter(Question.id == question_id, Question.user_id == current_user.id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")

    answer_text = (submission.answer if submission.answer is not None else submission.user_answer) or ""
    if not answer_text.strip():
        raise HTTPException(status_code=400, detail="Please provide an answer before submitting.")

    return _evaluate_and_save_attempt(q, answer_text, db)


@router.delete("/{question_id}/attempt")
def reset_question_attempt(
    question_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Question).filter(Question.id == question_id, Question.user_id == current_user.id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")

    q.user_attempted_answer = None
    q.is_user_correct = None
    db.commit()
    return {"message": "Attempt cleared.", "question_id": question_id}

@router.delete("/{question_id}")
def delete_question(
    question_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Question).filter(Question.id == question_id, Question.user_id == current_user.id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    db.delete(q)
    db.commit()
    return {"message": "Question deleted successfully.", "id": question_id}

@router.get("/lecture/{lecture_id}/export/pdf")
def export_questions_pdf(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    questions = db.query(Question).filter(Question.lecture_id == lecture_id).all()
    if not questions:
        raise HTTPException(status_code=400, detail="No questions have been generated yet for this lecture.")

    q_dicts = []
    for q in questions:
        opts = json.loads(q.options) if q.options else None
        q_dicts.append({
            "question": q.question,
            "difficulty": q.difficulty,
            "question_type": q.question_type,
            "options": opts,
            "correct_answer": q.correct_answer,
            "explanation": q.explanation
        })

    pdf_buffer = export_service.generate_questions_pdf(lecture.title, lecture.subject, q_dicts)
    filename = f"{lecture.title.replace(' ', '_')}_Questions.pdf"

    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
