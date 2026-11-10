from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel

class DashboardStatsOut(BaseModel):
    total_lectures: int
    processed_lectures: int
    total_study_notes: int
    generated_questions: int
    total_study_hours: float
    total_subjects: int

class ActivityOut(BaseModel):
    id: int
    action_type: str
    description: str
    lecture_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True

class SearchResultItem(BaseModel):
    result_type: str  # "lecture", "transcript", "note"
    lecture_id: int
    lecture_title: str
    subject: str
    snippet: str
    timestamp_seconds: Optional[float] = None
    timestamp_formatted: Optional[str] = None
    match_field: str

class SearchResponse(BaseModel):
    query: str
    count: int
    results: List[SearchResultItem]
