from fastapi import APIRouter
from app.api.auth import router as auth_router
from app.api.lectures import router as lectures_router
from app.api.transcripts import router as transcripts_router
from app.api.notes import router as notes_router
from app.api.comparison import router as comparison_router
from app.api.questions import router as questions_router
from app.api.chat import router as chat_router
from app.api.search import router as search_router
from app.api.stats import router as stats_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(lectures_router)
api_router.include_router(transcripts_router)
api_router.include_router(notes_router)
api_router.include_router(comparison_router)
api_router.include_router(questions_router)
api_router.include_router(chat_router)
api_router.include_router(search_router)
api_router.include_router(stats_router)
