import datetime
from sqlalchemy import Column, Integer, String, LargeBinary, DateTime, ForeignKey
from app.database import Base


class LectureAudioChunk(Base):
    __tablename__ = "lecture_audio_chunks"

    id = Column(Integer, primary_key=True, index=True)
    upload_id = Column(String(64), nullable=False, index=True)
    lecture_id = Column(Integer, ForeignKey("lectures.id", ondelete="CASCADE"), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    chunk_index = Column(Integer, nullable=False)
    data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
