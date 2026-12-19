from app.database import Base
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.models.note import Note
from app.models.question import Question
from app.models.chat import ChatMessage, AssistantMessage
from app.models.media import LectureAudioChunk
from app.models.processing_job import ProcessingJob
from app.models.activity import UserActivity

__all__ = [
    "Base",
    "User",
    "Lecture",
    "Transcript",
    "TranscriptSegment",
    "Note",
    "Question",
    "ChatMessage",
    "AssistantMessage",
    "LectureAudioChunk",
    "ProcessingJob",
    "UserActivity"
]
