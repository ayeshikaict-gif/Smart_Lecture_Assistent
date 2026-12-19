from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel

class QuestionGenerateRequest(BaseModel):
    # question_type: multiple_choice, short_answer, long_answer, true_false, mixed
    question_type: str = "multiple_choice"
    count: int = 5
    difficulty: str = "medium" # easy, medium, hard
    topic: Optional[str] = None

class QuestionOut(BaseModel):
    id: int
    lecture_id: int
    question_type: str
    difficulty: str
    question: str
    options: Optional[List[str]] = None
    correct_answer: str
    explanation: Optional[str] = None
    user_attempted_answer: Optional[str] = None
    is_user_correct: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True

class QuestionAnswerSubmit(BaseModel):
    question_id: int
    user_answer: str

class QuestionAttemptById(BaseModel):
    answer: Optional[str] = None
    user_answer: Optional[str] = None

class QuestionResultOut(BaseModel):
    question_id: int
    is_correct: bool
    correct_answer: str
    explanation: Optional[str] = None
