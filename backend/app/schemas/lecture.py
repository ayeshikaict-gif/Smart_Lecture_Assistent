from typing import Optional, List
from datetime import datetime, date
from pydantic import BaseModel

class LectureBase(BaseModel):
    title: str
    subject: str
    lecturer_name: Optional[str] = None
    lecture_date: Optional[date] = None
    description: Optional[str] = None

class LectureCreate(LectureBase):
    pass

class LectureUpdate(BaseModel):
    title: Optional[str] = None
    subject: Optional[str] = None
    lecturer_name: Optional[str] = None
    lecture_date: Optional[date] = None
    description: Optional[str] = None

class ProcessingJobOut(BaseModel):
    id: int
    stage: str
    status: str
    progress_percent: int
    details: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class LectureOut(LectureBase):
    id: int
    user_id: int
    audio_filename: Optional[str] = None
    audio_size_bytes: Optional[int] = None
    audio_duration_seconds: Optional[float] = None
    slide_filename: Optional[str] = None
    slide_page_count: int = 0
    status: str
    progress: int
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    processing_jobs: Optional[List[ProcessingJobOut]] = []

    class Config:
        from_attributes = True

class LectureProcessingStatus(BaseModel):
    id: int
    status: str
    progress: int
    error_message: Optional[str] = None
    stage: Optional[str] = None
