import datetime
from sqlalchemy import Column, Integer, String, Text, Float, Date, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

class Lecture(Base):
    __tablename__ = "lectures"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    
    title = Column(String(255), nullable=False, index=True)
    subject = Column(String(255), nullable=False, index=True)
    lecturer_name = Column(String(255), nullable=True)
    lecture_date = Column(Date, nullable=True)
    description = Column(Text, nullable=True)
    
    # Audio metadata & files
    audio_filename = Column(String(255), nullable=True)
    audio_path = Column(String(500), nullable=True)
    audio_size_bytes = Column(Integer, nullable=True)
    audio_duration_seconds = Column(Float, nullable=True)
    
    # Slide metadata & files
    slide_filename = Column(String(255), nullable=True)
    slide_path = Column(String(500), nullable=True)
    slide_page_count = Column(Integer, default=0)
    slide_extracted_text = Column(Text, nullable=True)  # JSON formatted slides with page number & text
    
    # Processing state
    # Stages: uploaded, preparing_audio, transcribing, creating_transcript, generating_study_materials, completed, failed
    status = Column(String(50), default="uploaded", index=True)
    progress = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="lectures")
    transcript = relationship("Transcript", back_populates="lecture", uselist=False, cascade="all, delete-orphan")
    notes = relationship("Note", back_populates="lecture", cascade="all, delete-orphan")
    questions = relationship("Question", back_populates="lecture", cascade="all, delete-orphan")
    chat_messages = relationship("ChatMessage", back_populates="lecture", cascade="all, delete-orphan")
    processing_jobs = relationship("ProcessingJob", back_populates="lecture", cascade="all, delete-orphan")
