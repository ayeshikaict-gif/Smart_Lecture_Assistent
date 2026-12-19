from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel

class CitationItem(BaseModel):
    source_type: str  # "transcript" or "slide"
    label: str        # e.g., "Transcript @ 04:20" or "Slide 3"
    timestamp_seconds: Optional[float] = None
    slide_page: Optional[int] = None
    snippet: str

class ChatMessageCreate(BaseModel):
    content: str

class ChatMessageOut(BaseModel):
    id: int
    lecture_id: Optional[int] = None
    role: str
    content: str
    citations: Optional[List[CitationItem]] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ChatResponse(BaseModel):
    user_message: ChatMessageOut
    assistant_message: ChatMessageOut
