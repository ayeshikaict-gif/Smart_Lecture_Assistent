from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app.models.user import User
from app.models.lecture import Lecture
from app.models.note import Note
from app.models.question import Question
from app.models.activity import UserActivity
from app.schemas.stats import DashboardStatsOut, ActivityOut
from app.core.deps import get_current_user

router = APIRouter(prefix="/stats", tags=["Dashboard & Statistics"])

@router.get("/dashboard", response_model=DashboardStatsOut)
def get_dashboard_statistics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    total_lectures = db.query(Lecture).filter(Lecture.user_id == current_user.id).count()
    processed_lectures = db.query(Lecture).filter(Lecture.user_id == current_user.id, Lecture.status == "completed").count()
    total_study_notes = db.query(Note).filter(Note.user_id == current_user.id).count()
    generated_questions = db.query(Question).filter(Question.user_id == current_user.id).count()
    
    # Calculate total duration in hours
    duration_sum = db.query(func.sum(Lecture.audio_duration_seconds)).filter(Lecture.user_id == current_user.id).scalar() or 0.0
    study_hours = round(duration_sum / 3600.0, 1)

    # Distinct subjects
    unique_subjects = db.query(Lecture.subject).filter(Lecture.user_id == current_user.id).distinct().count()

    return DashboardStatsOut(
        total_lectures=total_lectures,
        processed_lectures=processed_lectures,
        total_study_notes=total_study_notes,
        generated_questions=generated_questions,
        total_study_hours=study_hours,
        total_subjects=unique_subjects
    )

@router.get("/activities", response_model=List[ActivityOut])
def get_user_activities(
    limit: int = 10,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    acts = db.query(UserActivity).filter(
        UserActivity.user_id == current_user.id
    ).order_by(UserActivity.created_at.desc()).limit(limit).all()
    
    return acts
