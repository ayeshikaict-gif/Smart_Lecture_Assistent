import datetime
from sqlalchemy import Column, Integer, String, Text, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

class Transcript(Base):
    __tablename__ = "transcripts"

    id = Column(Integer, primary_key=True, index=True)
    lecture_id = Column(Integer, ForeignKey("lectures.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    
    full_text = Column(Text, nullable=False)
    language = Column(String(20), default="en")
    word_count = Column(Integer, default=0)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    lecture = relationship("Lecture", back_populates="transcript")
    segments = relationship("TranscriptSegment", back_populates="transcript", cascade="all, delete-orphan", order_by="TranscriptSegment.start_time")

class TranscriptSegment(Base):
    __tablename__ = "transcript_segments"

    id = Column(Integer, primary_key=True, index=True)
    transcript_id = Column(Integer, ForeignKey("transcripts.id", ondelete="CASCADE"), nullable=False, index=True)
    
    segment_index = Column(Integer, nullable=False)
    start_time = Column(Float, nullable=False, index=True)  # in seconds
    end_time = Column(Float, nullable=False)                # in seconds
    speaker = Column(String(50), nullable=True, default="Lecturer")
    text = Column(Text, nullable=False)
    slide_reference = Column(Integer, nullable=True)        # Associated slide page number

    # Relationships
    transcript = relationship("Transcript", back_populates="segments")
