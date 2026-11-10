from app.schemas.user import UserCreate, UserLogin, UserUpdate, UserPasswordUpdate, UserOut, Token, TokenData
from app.schemas.lecture import LectureCreate, LectureUpdate, LectureOut, LectureProcessingStatus
from app.schemas.transcript import TranscriptOut, TranscriptSegmentOut, TranscriptSegmentUpdate
from app.schemas.note import NoteGenerateRequest, NoteUpdate, NoteOut, SlideComparisonOut, SlideComparisonItem
from app.schemas.question import QuestionGenerateRequest, QuestionOut, QuestionAnswerSubmit, QuestionResultOut
from app.schemas.chat import ChatMessageCreate, ChatMessageOut, ChatResponse, CitationItem
from app.schemas.stats import DashboardStatsOut, ActivityOut, SearchResponse, SearchResultItem

__all__ = [
    "UserCreate", "UserLogin", "UserUpdate", "UserPasswordUpdate", "UserOut", "Token", "TokenData",
    "LectureCreate", "LectureUpdate", "LectureOut", "LectureProcessingStatus",
    "TranscriptOut", "TranscriptSegmentOut", "TranscriptSegmentUpdate",
    "NoteGenerateRequest", "NoteUpdate", "NoteOut", "SlideComparisonOut", "SlideComparisonItem",
    "QuestionGenerateRequest", "QuestionOut", "QuestionAnswerSubmit", "QuestionResultOut",
    "ChatMessageCreate", "ChatMessageOut", "ChatResponse", "CitationItem",
    "DashboardStatsOut", "ActivityOut", "SearchResponse", "SearchResultItem"
]
