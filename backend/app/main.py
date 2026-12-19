import os
import socket
import traceback
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

# Prefer IPv4 on Windows networks only (avoids IPv6 timeout stalls locally without affecting Linux/Vercel DNS)
if os.name == "nt":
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
from sqlalchemy import text
from app.config import settings
from app.database import engine, ensure_tables_created
import app.models  # noqa: F401 - Ensure all models are registered
from app.api import api_router

# Best-effort table initialization at boot (also retried lazily in get_db() on serverless cold starts)
try:
    ensure_tables_created()
except Exception as boot_err:
    print(f"[Startup] Deferred DB initialization: {boot_err}")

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


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"[Unhandled Error] {request.method} {request.url.path}: {exc}")
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"detail": f"Server error ({type(exc).__name__}): {str(exc)[:300]}"},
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
@app.get("/api/health")
def health_check():
    db_status = "ok"
    db_error = None
    try:
        ensure_tables_created()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as e:
        db_status = "error"
        db_error = f"{type(e).__name__}: {str(e)[:200]}"
    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "database": db_status,
        "database_error": db_error,
        "backend_type": "postgresql" if engine.url.drivername.startswith("postgresql") else "sqlite",
    }
