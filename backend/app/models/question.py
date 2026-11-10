import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    lecture_id = Column(Integer, ForeignKey("lectures.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Question types: multiple_choice, short_answer, long_answer, true_false
    question_type = Column(String(50), nullable=False, index=True)
    # Difficulty: easy, medium, hard
    difficulty = Column(String(20), nullable=False, default="medium")
    
    question = Column(Text, nullable=False)
    options = Column(Text, nullable=True)  # JSON array for multiple choice: ["Option A", "Option B", ...]
    correct_answer = Column(Text, nullable=False)
    explanation = Column(Text, nullable=True)
    
    # Interactive student practice
    user_attempted_answer = Column(Text, nullable=True)
    is_user_correct = Column(Integer, nullable=True)  # 1 for correct, 0 for incorrect, null for unattempted
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    lecture = relationship("Lecture", back_populates="questions")
    user = relationship("User", back_populates="questions")
