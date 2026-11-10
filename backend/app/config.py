import os
from typing import List
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Smart Lecture Assistant"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "smart_lecture_super_secret_jwt_key_2026_university_project_key_!@#")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database (PostgreSQL recommended for production, SQLite default for zero-config local development)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./smart_lecture.db")
    
    # Upload storage
    BASE_DIR: str = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    UPLOAD_DIR: str = os.path.join(BASE_DIR, "uploads")
    AUDIO_DIR: str = os.path.join(UPLOAD_DIR, "audio")
    SLIDES_DIR: str = os.path.join(UPLOAD_DIR, "slides")
    EXPORTS_DIR: str = os.path.join(UPLOAD_DIR, "exports")
    
    # Upload constraints
    MAX_AUDIO_SIZE_MB: int = 500
    MAX_SLIDE_SIZE_MB: int = 50
    ALLOWED_AUDIO_EXTENSIONS: List[str] = [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".webm", ".flac"]
    ALLOWED_SLIDE_EXTENSIONS: List[str] = [".pdf"]
    
    # AI Services Configuration
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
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

# Ensure directories exist
os.makedirs(settings.AUDIO_DIR, exist_ok=True)
os.makedirs(settings.SLIDES_DIR, exist_ok=True)
os.makedirs(settings.EXPORTS_DIR, exist_ok=True)
