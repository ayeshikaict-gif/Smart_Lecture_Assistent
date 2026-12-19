import os
import shutil
import uuid
import datetime
import json
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks, Query, Header, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.config import settings
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.models.note import Note
from app.models.question import Question
from app.models.media import LectureAudioChunk
from app.models.processing_job import ProcessingJob
from app.models.activity import UserActivity
from app.schemas.lecture import LectureOut, LectureUpdate, LectureProcessingStatus
from app.core.deps import get_current_user
from app.services.audio_processor import audio_processor
from app.services.pdf_service import pdf_service
from app.services.transcription_service import transcription_service
from app.services.note_generator import note_generator
from app.services.question_generator import question_generator

router = APIRouter(prefix="/lectures", tags=["Lecture Management"])

_IS_VERCEL = bool(os.getenv("VERCEL"))
_DB_CHUNK_BYTES = 2 * 1024 * 1024  # 2 MB slices when persisting audio to DB


def _ensure_upload_dirs() -> None:
    for d in (settings.AUDIO_DIR, settings.SLIDES_DIR, settings.EXPORTS_DIR):
        os.makedirs(d, exist_ok=True)


def _persist_audio_file_to_db(db: Session, lecture_id: int, user_id: int, audio_path: str) -> None:
    """Stores audio bytes in LectureAudioChunk so stateless Vercel containers can always read/play it."""
    if not audio_path or not os.path.exists(audio_path):
        return
    try:
        upload_id = uuid.uuid4().hex
        with open(audio_path, "rb") as f:
            idx = 0
            while True:
                buf = f.read(_DB_CHUNK_BYTES)
                if not buf:
                    break
                db.add(LectureAudioChunk(
                    upload_id=upload_id,
                    lecture_id=lecture_id,
                    user_id=user_id,
                    chunk_index=idx,
                    data=buf,
                ))
                idx += 1
        db.commit()
    except Exception as e:
        print(f"[Lectures] Warning persisting audio chunks to DB: {e}")


def _ensure_audio_on_disk(lecture: Lecture, db: Session) -> Optional[str]:
    """Returns a readable local audio path, reassembling from DB chunks if running on a fresh serverless container."""
    if lecture.audio_path and os.path.exists(lecture.audio_path) and os.path.getsize(lecture.audio_path) > 0:
        return lecture.audio_path

    chunks = (
        db.query(LectureAudioChunk)
        .filter(LectureAudioChunk.lecture_id == lecture.id)
        .order_by(LectureAudioChunk.chunk_index.asc())
        .all()
    )
    if not chunks:
        return lecture.audio_path if (lecture.audio_path and os.path.exists(lecture.audio_path)) else None

    _ensure_upload_dirs()
    safe_name = os.path.basename(lecture.audio_filename or f"lecture_{lecture.id}.mp3")
    restored_path = os.path.join(settings.AUDIO_DIR, f"restored_{lecture.id}_{safe_name}")
    with open(restored_path, "wb") as out:
        for ch in chunks:
            out.write(ch.data)
    lecture.audio_path = restored_path
    db.commit()
    return restored_path


def _run_lecture_processing_pipeline(lecture_id: int):
    """Runs the complete transcription, study notes, and exam question pipeline."""
    from app.database import SessionLocal
    db = SessionLocal()
    try:
        lecture = db.query(Lecture).filter(Lecture.id == lecture_id).first()
        if not lecture:
            return

        def update_stage(stage: str, progress: int, details: str = ""):
            lecture.status = stage
            lecture.progress = progress
            db.commit()
            job = ProcessingJob(
                lecture_id=lecture.id,
                stage=stage,
                status="in_progress",
                progress_percent=progress,
                details=details,
            )
            db.add(job)
            db.commit()

        # Stage 1: Preparing audio (restore from DB chunks if needed on serverless)
        update_stage("preparing_audio", 15, "Validating audio format and preparing recording...")
        audio_path = _ensure_audio_on_disk(lecture, db)
        if audio_path and os.path.exists(audio_path):
            web_path = audio_processor.ensure_web_compatible_audio(audio_path)
            if web_path != audio_path and os.path.exists(web_path):
                lecture.audio_path = web_path
                lecture.audio_filename = os.path.basename(web_path)
                audio_path = web_path
                db.commit()

            duration = audio_processor.get_audio_duration(audio_path)
            lecture.audio_duration_seconds = duration
            db.commit()

        # Stage 2: Extracting slide text if uploaded
        slide_dict = None
        if lecture.slide_path and os.path.exists(lecture.slide_path):
            update_stage("extracting_slides", 30, "Extracting text and structure from uploaded lecture slides...")
            slide_dict = pdf_service.extract_text_from_pdf(lecture.slide_path)
            lecture.slide_page_count = slide_dict.get("page_count", 0)
            lecture.slide_extracted_text = slide_dict.get("pages_json")
            db.commit()

        # Stage 3: Transcribing audio (Gemini Native Audio -> Whisper -> SpeechRecognition)
        update_stage("transcribing", 50, "Transcribing lecture audio...")
        transcription_result = transcription_service.transcribe_audio(
            audio_path=audio_path or "",
            lecture_title=lecture.title,
            subject=lecture.subject,
            slide_text_dict=slide_dict,
            duration_seconds=lecture.audio_duration_seconds or 300.0,
        )

        # Stage 4: Creating transcript records
        update_stage("creating_transcript", 70, "Formatting paragraphs and timestamps...")

        existing_t = db.query(Transcript).filter(Transcript.lecture_id == lecture.id).first()
        if existing_t:
            db.delete(existing_t)
            db.commit()

        transcript = Transcript(
            lecture_id=lecture.id,
            full_text=transcription_result["full_text"],
            language=transcription_result.get("language", "en"),
            word_count=transcription_result.get("word_count", 0),
        )
        db.add(transcript)
        db.commit()
        db.refresh(transcript)

        for seg in transcription_result.get("segments", []):
            db_seg = TranscriptSegment(
                transcript_id=transcript.id,
                segment_index=seg.get("segment_index", 1),
                start_time=seg.get("start_time", 0.0),
                end_time=seg.get("end_time", 0.0),
                speaker=seg.get("speaker", "Lecturer"),
                text=seg.get("text", ""),
                slide_reference=seg.get("slide_reference"),
            )
            db.add(db_seg)
        db.commit()

        # Stage 5: Generating study materials (Notes & Exam Practice Q&A)
        update_stage("generating_study_materials", 85, "Synthesizing lecture transcript into study notes and exam questions...")

        domain_info = note_generator._get_domain_knowledge(transcription_result["full_text"], lecture.title, lecture.subject)
        if len(lecture.title.strip()) <= 3 or lecture.title.lower() in [
            "aa", "a", "untitled", "test", "recording", "audio", "web", "ccc", "cccccccccccc",
            "university academic lecture", "university lecture study material",
        ]:
            lecture.title = domain_info["topic"]
            lecture.subject = domain_info["subject"]
            db.commit()

        # Clear existing notes and auto-generated questions on retry to avoid duplicates
        db.query(Note).filter(Note.lecture_id == lecture.id).delete()
        db.query(Question).filter(Question.lecture_id == lecture.id).delete()
        db.commit()

        # Generate structured study notes + exam questions concurrently for fast turnaround on serverless
        from concurrent.futures import ThreadPoolExecutor

        slide_text_for_notes = slide_dict.get("full_text", "") if slide_dict else (lecture.slide_extracted_text or "")
        slide_text_for_qs = slide_dict.get("full_text", "") if slide_dict else ""
        note_categories = [
            "quick_summary",
            "short_notes",
            "detailed_notes",
            "topic_wise",
            "revision_notes",
        ]

        with ThreadPoolExecutor(max_workers=4) as pool:
            note_futures = {
                cat: pool.submit(
                    note_generator.generate_notes,
                    note_type=cat,
                    lecture_title=lecture.title,
                    subject=lecture.subject,
                    transcript_text=transcription_result["full_text"],
                    slide_text=slide_text_for_notes,
                )
                for cat in note_categories
            }
            q_future = pool.submit(
                question_generator.generate_questions,
                lecture_title=lecture.title,
                subject=lecture.subject,
                transcript_text=transcription_result["full_text"],
                slide_text=slide_text_for_qs,
                question_type="multiple_choice",
                count=5,
                difficulty="medium",
            )

            for cat in note_categories:
                res_note = note_futures[cat].result()
                db.add(Note(
                    lecture_id=lecture.id,
                    user_id=lecture.user_id,
                    note_type=cat,
                    title=res_note["title"],
                    content_markdown=res_note["content"],
                ))
            db.commit()

            try:
                generated_qs = q_future.result()
                for q_item in generated_qs:
                    db.add(Question(
                        lecture_id=lecture.id,
                        user_id=lecture.user_id,
                        question_type="multiple_choice",
                        difficulty="medium",
                        question=q_item["question"],
                        options=json.dumps(q_item.get("options", [])),
                        correct_answer=q_item["correct_answer"],
                        explanation=q_item.get("explanation", ""),
                    ))
                db.commit()
            except Exception as q_err:
                print(f"[Pipeline] Questions auto-generation warning: {q_err}")

        # Stage 6: Completed
        lecture.status = "completed"
        lecture.progress = 100
        lecture.error_message = None
        db.commit()

        final_job = ProcessingJob(
            lecture_id=lecture.id,
            stage="completed",
            status="completed",
            progress_percent=100,
            details="Lecture processing completed successfully.",
        )
        db.add(final_job)
        act = UserActivity(
            user_id=lecture.user_id,
            lecture_id=lecture.id,
            action_type="transcription_complete",
            description=f"Transcription completed for '{lecture.title}'.",
        )
        db.add(act)
        db.commit()

    except Exception as e:
        print(f"[Pipeline Error for lecture {lecture_id}]: {e}")
        lecture = db.query(Lecture).filter(Lecture.id == lecture_id).first()
        if lecture:
            lecture.status = "failed"
            lecture.error_message = str(e)
            db.commit()
            fail_job = ProcessingJob(
                lecture_id=lecture.id,
                stage="failed",
                status="failed",
                progress_percent=0,
                details=f"Error: {str(e)}",
            )
            db.add(fail_job)
            db.commit()
    finally:
        db.close()


# --- Chunked Upload Endpoints (supports large audio recordings on Vercel without hitting 4.5 MB limit) ---

@router.post("/upload/chunk")
async def upload_audio_chunk(
    upload_id: str = Form(...),
    chunk_index: int = Form(...),
    chunk_file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = await chunk_file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio chunk received.")

    # Upsert chunk in case of retry
    existing = (
        db.query(LectureAudioChunk)
        .filter(
            LectureAudioChunk.upload_id == upload_id,
            LectureAudioChunk.user_id == current_user.id,
            LectureAudioChunk.chunk_index == chunk_index,
        )
        .first()
    )
    if existing:
        existing.data = data
    else:
        db.add(LectureAudioChunk(
            upload_id=upload_id,
            lecture_id=None,
            user_id=current_user.id,
            chunk_index=chunk_index,
            data=data,
        ))
    db.commit()
    return {"upload_id": upload_id, "chunk_index": chunk_index, "bytes": len(data)}


@router.post("/upload/complete", response_model=LectureOut, status_code=status.HTTP_201_CREATED)
async def complete_chunked_upload(
    background_tasks: BackgroundTasks,
    upload_id: str = Form(...),
    title: str = Form(...),
    subject: str = Form(...),
    audio_filename: str = Form(...),
    lecturer_name: Optional[str] = Form(None),
    lecture_date: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    slide_file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_audio_name = audio_filename or "recording.mp3"
    _, audio_ext = os.path.splitext(clean_audio_name.lower())
    if audio_ext not in settings.ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported audio extension: {audio_ext}")

    chunks = (
        db.query(LectureAudioChunk)
        .filter(
            LectureAudioChunk.upload_id == upload_id,
            LectureAudioChunk.user_id == current_user.id,
        )
        .order_by(LectureAudioChunk.chunk_index.asc())
        .all()
    )
    if not chunks:
        raise HTTPException(status_code=400, detail="No uploaded audio chunks found for this upload.")

    _ensure_upload_dirs()
    file_id = uuid.uuid4().hex
    saved_audio_path = os.path.join(settings.AUDIO_DIR, f"{current_user.id}_{file_id}_{os.path.basename(clean_audio_name)}")
    audio_size = 0
    with open(saved_audio_path, "wb") as out:
        for ch in chunks:
            out.write(ch.data)
            audio_size += len(ch.data)

    slide_filename = None
    saved_slide_path = None
    if slide_file and slide_file.filename:
        slide_filename = slide_file.filename
        _, slide_ext = os.path.splitext(slide_filename.lower())
        if slide_ext not in settings.ALLOWED_SLIDE_EXTENSIONS:
            raise HTTPException(status_code=400, detail="Lecture slides must be in PDF format (.pdf).")
        saved_slide_path = os.path.join(settings.SLIDES_DIR, f"{current_user.id}_{file_id}_{os.path.basename(slide_filename)}")
        with open(saved_slide_path, "wb") as buffer:
            shutil.copyfileobj(slide_file.file, buffer)

    parsed_date = None
    if lecture_date:
        try:
            parsed_date = datetime.date.fromisoformat(lecture_date)
        except Exception:
            pass

    lecture = Lecture(
        user_id=current_user.id,
        title=title.strip(),
        subject=subject.strip(),
        lecturer_name=lecturer_name.strip() if lecturer_name else None,
        lecture_date=parsed_date,
        description=description.strip() if description else None,
        audio_filename=os.path.basename(clean_audio_name),
        audio_path=saved_audio_path,
        audio_size_bytes=audio_size,
        slide_filename=slide_filename,
        slide_path=saved_slide_path,
        status="uploaded",
        progress=5,
    )
    db.add(lecture)
    db.commit()
    db.refresh(lecture)

    # Link all uploaded chunks to the newly created lecture
    for ch in chunks:
        ch.lecture_id = lecture.id
    db.commit()

    act = UserActivity(
        user_id=current_user.id,
        lecture_id=lecture.id,
        action_type="upload_lecture",
        description=f"Uploaded lecture '{lecture.title}'.",
    )
    db.add(act)
    db.commit()

    # On local dev, start background processing immediately; on Vercel, frontend calls /process in a dedicated request
    if not _IS_VERCEL:
        background_tasks.add_task(_run_lecture_processing_pipeline, lecture.id)

    return lecture


@router.post("", response_model=LectureOut, status_code=status.HTTP_201_CREATED)
async def create_lecture(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    subject: str = Form(...),
    lecturer_name: Optional[str] = Form(None),
    lecture_date: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    audio_file: UploadFile = File(...),
    slide_file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    audio_filename = audio_file.filename or "recording.mp3"
    _, audio_ext = os.path.splitext(audio_filename.lower())
    if audio_ext not in settings.ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported audio extension: {audio_ext}")

    slide_filename = None
    if slide_file and slide_file.filename:
        slide_filename = slide_file.filename
        _, slide_ext = os.path.splitext(slide_filename.lower())
        if slide_ext not in settings.ALLOWED_SLIDE_EXTENSIONS:
            raise HTTPException(status_code=400, detail="Lecture slides must be in PDF format (.pdf).")

    _ensure_upload_dirs()
    file_id = uuid.uuid4().hex
    saved_audio_name = f"{current_user.id}_{file_id}_{os.path.basename(audio_filename)}"
    saved_audio_path = os.path.join(settings.AUDIO_DIR, saved_audio_name)

    with open(saved_audio_path, "wb") as buffer:
        shutil.copyfileobj(audio_file.file, buffer)

    audio_size = os.path.getsize(saved_audio_path)

    saved_slide_path = None
    if slide_file and slide_filename:
        saved_slide_name = f"{current_user.id}_{file_id}_{os.path.basename(slide_filename)}"
        saved_slide_path = os.path.join(settings.SLIDES_DIR, saved_slide_name)
        with open(saved_slide_path, "wb") as buffer:
            shutil.copyfileobj(slide_file.file, buffer)

    parsed_date = None
    if lecture_date:
        try:
            parsed_date = datetime.date.fromisoformat(lecture_date)
        except Exception:
            pass

    lecture = Lecture(
        user_id=current_user.id,
        title=title.strip(),
        subject=subject.strip(),
        lecturer_name=lecturer_name.strip() if lecturer_name else None,
        lecture_date=parsed_date,
        description=description.strip() if description else None,
        audio_filename=os.path.basename(audio_filename),
        audio_path=saved_audio_path,
        audio_size_bytes=audio_size,
        slide_filename=slide_filename,
        slide_path=saved_slide_path,
        status="uploaded",
        progress=5,
    )
    db.add(lecture)
    db.commit()
    db.refresh(lecture)

    # Persist audio chunks to DB on Vercel so processing & playback work across stateless containers
    if _IS_VERCEL:
        _persist_audio_file_to_db(db, lecture.id, current_user.id, saved_audio_path)

    act = UserActivity(
        user_id=current_user.id,
        lecture_id=lecture.id,
        action_type="upload_lecture",
        description=f"Uploaded lecture '{lecture.title}'.",
    )
    db.add(act)
    db.commit()

    if not _IS_VERCEL:
        background_tasks.add_task(_run_lecture_processing_pipeline, lecture.id)

    return lecture


@router.post("/{lecture_id}/process", response_model=LectureOut)
def process_lecture_now(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Runs lecture transcription, notes, and question generation reliably in the active request (used on Vercel)."""
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    if lecture.status == "completed":
        return lecture

    _run_lecture_processing_pipeline(lecture.id)
    db.expire_all()
    refreshed = db.query(Lecture).filter(Lecture.id == lecture_id).first()
    return refreshed


@router.get("", response_model=List[LectureOut])
def list_lectures(
    search: Optional[str] = None,
    subject: Optional[str] = None,
    status_filter: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Lecture).filter(Lecture.user_id == current_user.id)

    if search:
        search_fmt = f"%{search.strip()}%"
        query = query.filter(
            (Lecture.title.ilike(search_fmt))
            | (Lecture.description.ilike(search_fmt))
            | (Lecture.lecturer_name.ilike(search_fmt))
        )

    if subject and subject.strip() and subject != "all":
        query = query.filter(Lecture.subject == subject.strip())

    if status_filter and status_filter.strip() and status_filter != "all":
        query = query.filter(Lecture.status == status_filter.strip())

    return query.order_by(Lecture.created_at.desc()).all()


@router.get("/{lecture_id}", response_model=LectureOut)
def get_lecture(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")
    return lecture


@router.get("/{lecture_id}/status", response_model=LectureProcessingStatus)
def get_lecture_status(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")
    return LectureProcessingStatus(
        id=lecture.id,
        status=lecture.status,
        progress=lecture.progress,
        error_message=lecture.error_message,
        stage=lecture.status,
    )


@router.post("/{lecture_id}/retry", response_model=LectureOut)
def retry_processing(
    lecture_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    lecture.status = "uploaded"
    lecture.progress = 5
    lecture.error_message = None
    db.commit()
    db.refresh(lecture)

    if _IS_VERCEL:
        _run_lecture_processing_pipeline(lecture.id)
        db.expire_all()
        return db.query(Lecture).filter(Lecture.id == lecture_id).first()
    else:
        background_tasks.add_task(_run_lecture_processing_pipeline, lecture.id)
        return lecture


@router.put("/{lecture_id}", response_model=LectureOut)
def update_lecture(
    lecture_id: int,
    update_in: LectureUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    if update_in.title is not None:
        lecture.title = update_in.title.strip()
    if update_in.subject is not None:
        lecture.subject = update_in.subject.strip()
    if update_in.lecturer_name is not None:
        lecture.lecturer_name = update_in.lecturer_name.strip()
    if update_in.lecture_date is not None:
        lecture.lecture_date = update_in.lecture_date
    if update_in.description is not None:
        lecture.description = update_in.description.strip()

    db.commit()
    db.refresh(lecture)
    return lecture


@router.delete("/{lecture_id}", status_code=status.HTTP_200_OK)
def delete_lecture(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")

    if lecture.audio_path and os.path.exists(lecture.audio_path):
        try:
            os.remove(lecture.audio_path)
        except Exception:
            pass

    if lecture.slide_path and os.path.exists(lecture.slide_path):
        try:
            os.remove(lecture.slide_path)
        except Exception:
            pass

    db.query(LectureAudioChunk).filter(LectureAudioChunk.lecture_id == lecture_id).delete()
    db.delete(lecture)
    db.commit()
    return {"message": "Lecture deleted successfully.", "id": lecture_id}


@router.get("/{lecture_id}/audio")
def get_lecture_audio(
    lecture_id: int,
    token: Optional[str] = Query(None),
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Audio file not found.")

    audio_file_to_serve = _ensure_audio_on_disk(lecture, db)
    if not audio_file_to_serve or not os.path.exists(audio_file_to_serve):
        raise HTTPException(status_code=404, detail="Audio file not found.")

    audio_file_to_serve = audio_processor.ensure_web_compatible_audio(audio_file_to_serve)
    if not os.path.exists(audio_file_to_serve):
        audio_file_to_serve = lecture.audio_path

    ext = os.path.splitext(audio_file_to_serve)[1].lower()
    media_type = {
        ".mp3": "audio/mpeg",
        ".wav": "audio/wav",
        ".ogg": "audio/ogg",
        ".opus": "audio/ogg",
        ".m4a": "audio/mp4",
        ".mp4": "audio/mp4",
        ".aac": "audio/aac",
        ".webm": "audio/webm",
        ".flac": "audio/flac",
    }.get(ext, "audio/mpeg")

    return FileResponse(
        audio_file_to_serve,
        media_type=media_type,
        filename=os.path.basename(audio_file_to_serve),
        headers={
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=3600",
        },
    )


@router.get("/{lecture_id}/slides")
def get_lecture_slides(
    lecture_id: int,
    token: Optional[str] = Query(None),
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id).first()
    if not lecture or not lecture.slide_path or not os.path.exists(lecture.slide_path):
        raise HTTPException(status_code=404, detail="Slides PDF not found.")
    return FileResponse(
        lecture.slide_path,
        media_type="application/pdf",
        filename=lecture.slide_filename or "lecture_slides.pdf",
        headers={
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=3600",
        },
    )
