import os
import socket
from fastapi import FastAPI

# Prefer IPv4 for outbound API calls (avoids 60s+ IPv6 timeout stalls on Windows networks)
_orig_getaddrinfo = socket.getaddrinfo
def _prefer_ipv4_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    if family == 0:
        try:
            res = _orig_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)
            if res:
                return res
        except socket.gaierror:
            pass
    return _orig_getaddrinfo(host, port, family, type, proto, flags)
socket.getaddrinfo = _prefer_ipv4_getaddrinfo

from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import engine, Base
import app.models # Ensure all models are registered
from app.api import api_router

# Initialize database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Smart Lecture Assistant — AI-Powered Lecture Transcription, Note Generation and Exam Preparation System API"
)

# CORS configuration (allow_origin_regex echoes requesting origin cleanly with credentials)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o for o in settings.BACKEND_CORS_ORIGINS if o != "*"],
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API v1 router
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "name": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "healthy",
        "documentation": "/docs"
    }

@app.get("/health")
def health_check():
    return {"status": "ok"}
