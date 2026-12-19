import os
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import NullPool
from app.config import settings


def _normalize_database_url(raw_url: str) -> str:
    url = (raw_url or "").strip()
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql://", 1)

    if url.startswith("postgresql://"):
        parts = urlsplit(url)
        # Strip channel_binding param which can fail on older libpq in serverless runtimes
        params = [
            (k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
            if k.lower() != "channel_binding"
        ]
        # Ensure sslmode=require for Neon / cloud Postgres if not set and host is remote
        has_ssl = any(k.lower() == "sslmode" for k, _ in params)
        if not has_ssl and parts.hostname not in ("localhost", "127.0.0.1", None):
            params.append(("sslmode", "require"))
        url = urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(params), parts.fragment))

        # Explicitly select whichever Postgres driver is installed (handles SQLAlchemy 2.0 & 2.1+)
        try:
            import psycopg  # noqa: F401
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        except ImportError:
            try:
                import psycopg2  # noqa: F401
                url = url.replace("postgresql://", "postgresql+psycopg2://", 1)
            except ImportError:
                pass

    return url


database_url = _normalize_database_url(settings.DATABASE_URL)

# Configure SQLite or PostgreSQL (use NullPool on Vercel Serverless to avoid stale/leaked PgBouncer connections)
engine_kwargs = {"pool_pre_ping": True}
if database_url.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    engine_kwargs["connect_args"] = {"connect_timeout": 10}
    if os.getenv("VERCEL"):
        engine_kwargs["poolclass"] = NullPool

engine = create_engine(database_url, **engine_kwargs)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

_tables_initialized = False


def ensure_tables_created() -> None:
    """Safely creates all DB tables and seeds the demo account once (with retry on serverless cold start)."""
    global _tables_initialized
    if _tables_initialized:
        return

    import app.models  # noqa: F401 - register all ORM models
    Base.metadata.create_all(bind=engine)

    # Ensure demo student account exists so "Use demo account" works immediately on fresh cloud DBs
    try:
        from app.models.user import User
        from app.core.security import get_password_hash

        db = SessionLocal()
        try:
            demo = db.query(User).filter(User.email == "student@university.edu").first()
            if not demo:
                db.add(User(
                    email="student@university.edu",
                    full_name="Demo Student",
                    hashed_password=get_password_hash("student123"),
                    university="University",
                    faculty_or_major="Computer Science",
                    is_active=True,
                ))
                db.commit()
        finally:
            db.close()
    except Exception as e:
        print(f"[Database] Demo user seed warning: {e}")

    _tables_initialized = True


def get_db():
    ensure_tables_created()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
