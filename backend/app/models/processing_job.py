import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

class ProcessingJob(Base):
    __tablename__ = "processing_jobs"

    id = Column(Integer, primary_key=True, index=True)
    lecture_id = Column(Integer, ForeignKey("lectures.id", ondelete="CASCADE"), nullable=False, index=True)
    
    stage = Column(String(50), nullable=False) # "file_uploaded", "preparing_audio", "transcribing", "creating_transcript", "generating_study_materials", "completed", "failed"
    status = Column(String(20), default="pending") # "pending", "in_progress", "completed", "failed"
    progress_percent = Column(Integer, default=0)
    details = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    lecture = relationship("Lecture", back_populates="processing_jobs")
