from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel

class NoteGenerateRequest(BaseModel):
    # note_type: quick_summary, short_notes, detailed_notes, topic_wise, revision_notes, slide_comparison
    note_type: str
    custom_instructions: Optional[str] = None

class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content_markdown: Optional[str] = None
    is_favorite: Optional[bool] = None

class NoteOut(BaseModel):
    id: int
    lecture_id: int
    user_id: int
    note_type: str
    title: str
    content_markdown: str
    slide_content: Optional[str] = None
    spoken_content: Optional[str] = None
    combined_content: Optional[str] = None
    is_favorite: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class SlideComparisonItem(BaseModel):
    slide_number: int
    slide_title: str
    slide_content: str
    spoken_explanation: str
    combined_notes: str
    has_additional_spoken_detail: bool

class SlideComparisonOut(BaseModel):
    lecture_id: int
    title: str
    items: List[SlideComparisonItem]
