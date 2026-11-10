import datetime
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

class Note(Base):
    __tablename__ = "notes"

    id = Column(Integer, primary_key=True, index=True)
    lecture_id = Column(Integer, ForeignKey("lectures.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Types: quick_summary, short_notes, detailed_notes, topic_wise, revision_notes, slide_comparison
    note_type = Column(String(50), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    content_markdown = Column(Text, nullable=False)
    
    # Optional fields specifically for slide vs spoken explanation comparison
    slide_content = Column(Text, nullable=True)
    spoken_content = Column(Text, nullable=True)
    combined_content = Column(Text, nullable=True)
    
    is_favorite = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    lecture = relationship("Lecture", back_populates="notes")
    user = relationship("User", back_populates="notes")
