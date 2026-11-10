from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript
from app.models.note import Note
from app.models.activity import UserActivity
from app.schemas.note import NoteGenerateRequest, NoteUpdate, NoteOut
from app.core.deps import get_current_user
from app.services.note_generator import note_generator
from app.services.export_service import export_service

router = APIRouter(prefix="/notes", tags=["AI Study Notes"])

@router.post("/generate/{lecture_id}", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def generate_lecture_note(
    lecture_id: int,
    req: NoteGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")
        
    transcript = db.query(Transcript).filter(Transcript.lecture_id == lecture_id).first()
    transcript_text = transcript.full_text if transcript else ""
    slide_text = lecture.slide_extracted_text or ""

    if not transcript_text and not slide_text:
        raise HTTPException(status_code=400, detail="Cannot generate notes: lecture has neither transcript nor slides available.")

    res = note_generator.generate_notes(
        note_type=req.note_type,
        lecture_title=lecture.title,
        subject=lecture.subject,
        transcript_text=transcript_text,
        slide_text=slide_text,
        custom_instructions=req.custom_instructions
    )

    note = Note(
        lecture_id=lecture.id,
        user_id=current_user.id,
        note_type=req.note_type,
        title=res["title"],
        content_markdown=res["content"]
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    # Log activity
    act = UserActivity(user_id=current_user.id, lecture_id=lecture.id, action_type="notes_generated", description=f"Generated {note.title}.")
    db.add(act)
    db.commit()

    return note

@router.get("/lecture/{lecture_id}", response_model=List[NoteOut])
def list_lecture_notes(
    lecture_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    lecture = db.query(Lecture).filter(Lecture.id == lecture_id, Lecture.user_id == current_user.id).first()
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found.")
        
    notes = db.query(Note).filter(Note.lecture_id == lecture_id).order_by(Note.created_at.desc()).all()
    return notes

@router.get("/all", response_model=List[NoteOut])
def list_all_user_notes(
    note_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(Note).filter(Note.user_id == current_user.id)
    if note_type and note_type != "all":
        query = query.filter(Note.note_type == note_type)
    return query.order_by(Note.created_at.desc()).all()

@router.get("/{note_id}", response_model=NoteOut)
def get_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")
    return note

@router.put("/{note_id}", response_model=NoteOut)
def update_note(
    note_id: int,
    update_in: NoteUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")
        
    if update_in.title is not None:
        note.title = update_in.title.strip()
    if update_in.content_markdown is not None:
        note.content_markdown = update_in.content_markdown
    if update_in.is_favorite is not None:
        note.is_favorite = update_in.is_favorite
        
    db.commit()
    db.refresh(note)
    return note

@router.delete("/{note_id}")
def delete_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")
        
    db.delete(note)
    db.commit()
    return {"message": "Note deleted successfully.", "id": note_id}

@router.get("/{note_id}/export/pdf")
def export_note_pdf(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")
        
    lecture = db.query(Lecture).filter(Lecture.id == note.lecture_id).first()
    subject = lecture.subject if lecture else "General"

    pdf_buffer = export_service.generate_notes_pdf(note.title, subject, note.content_markdown)
    filename = f"{note.title.replace(' ', '_')}.pdf"
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/{note_id}/export/markdown")
def export_note_markdown(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == current_user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")
        
    filename = f"{note.title.replace(' ', '_')}.md"
    return Response(
        content=note.content_markdown,
        media_type="text/markdown",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
