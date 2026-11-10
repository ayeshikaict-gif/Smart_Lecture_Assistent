from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel

class TranscriptSegmentBase(BaseModel):
    segment_index: int
    start_time: float
    end_time: float
    speaker: Optional[str] = "Lecturer"
    text: str
    slide_reference: Optional[int] = None

class TranscriptSegmentUpdate(BaseModel):
    text: str

class TranscriptSegmentOut(TranscriptSegmentBase):
    id: int
    transcript_id: int

    class Config:
        from_attributes = True

class TranscriptOut(BaseModel):
    id: int
    lecture_id: int
    full_text: str
    language: str
    word_count: int
    created_at: datetime
    updated_at: datetime
    segments: List[TranscriptSegmentOut] = []

    class Config:
        from_attributes = True
