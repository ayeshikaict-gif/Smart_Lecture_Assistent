import os
from typing import List
from pydantic_settings import BaseSettings

_IS_VERCEL = bool(os.getenv("VERCEL"))
_APP_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_APP_DIR)
_PROJECT_ROOT = os.path.dirname(_BACKEND_DIR)

_DEFAULT_DB_FILE = (
    "/tmp/smart_lecture.db"
    if _IS_VERCEL
    else os.path.join(_PROJECT_ROOT, "smart_lecture.db").replace("\\", "/")
)
_DEFAULT_UPLOAD_DIR = (
    "/tmp/smart_lecture_uploads"
    if _IS_VERCEL
    else os.path.join(_BACKEND_DIR, "uploads")
)


class Settings(BaseSettings):
    PROJECT_NAME: str = "Smart Lecture Assistant"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"

    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "smart_lecture_super_secret_jwt_key_2026_university_project_key_!@#")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Database (PostgreSQL recommended for production, SQLite default for zero-config local development)
    DATABASE_URL: str = (
        os.getenv("DATABASE_URL")
        or os.getenv("POSTGRES_URL")
        or os.getenv("POSTGRES_URL_NON_POOLING")
        or os.getenv("POSTGRES_PRISMA_URL")
        or f"sqlite:///{_DEFAULT_DB_FILE}"
    )

    # Upload storage
    BASE_DIR: str = _BACKEND_DIR
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", _DEFAULT_UPLOAD_DIR)
    AUDIO_DIR: str = os.path.join(os.getenv("UPLOAD_DIR", _DEFAULT_UPLOAD_DIR), "audio")
    SLIDES_DIR: str = os.path.join(os.getenv("UPLOAD_DIR", _DEFAULT_UPLOAD_DIR), "slides")
    EXPORTS_DIR: str = os.path.join(os.getenv("UPLOAD_DIR", _DEFAULT_UPLOAD_DIR), "exports")

    # Upload constraints
    MAX_AUDIO_SIZE_MB: int = 500
    MAX_SLIDE_SIZE_MB: int = 50
    ALLOWED_AUDIO_EXTENSIONS: List[str] = [
        ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".opus", ".webm", ".flac", ".mp4", ".mpeg", ".mpga", ".3gp"
    ]
    ALLOWED_SLIDE_EXTENSIONS: List[str] = [".pdf"]

    # AI Services Configuration
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-flash-lite-latest")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    WHISPER_MODEL: str = os.getenv("WHISPER_MODEL", "whisper-1")

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "*"
    ]

    class Config:
        env_file = ".env"
        extra = "allow"


settings = Settings()

# Ensure upload directories exist (fallback to /tmp if filesystem is read-only)
for _dir_attr in ("AUDIO_DIR", "SLIDES_DIR", "EXPORTS_DIR"):
    _dir_path = getattr(settings, _dir_attr)
    try:
        os.makedirs(_dir_path, exist_ok=True)
    except OSError:
        _fallback = os.path.join("/tmp/smart_lecture_uploads", _dir_attr.split("_")[0].lower())
        setattr(settings, _dir_attr, _fallback)
        os.makedirs(_fallback, exist_ok=True)
