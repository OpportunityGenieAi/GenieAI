"""Institution image for a scholarship: admin uploads a picture or sets a link; everyone can view it."""
import base64
import binascii
import time
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_admin
from app.models import Scholarship, User
from app.models_images import ScholarshipImage

router = APIRouter(prefix="/scholarship-image", tags=["scholarship-images"])

MAX_BYTES = 5 * 1024 * 1024


class UploadIn(BaseModel):
    data: str  # base64 of the picture
    content_type: str = "image/jpeg"


class LinkIn(BaseModel):
    url: str


def _scholarship(db: Session, sid: str) -> Scholarship:
    try:
        uuid.UUID(sid)
    except ValueError:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    s = db.query(Scholarship).filter(Scholarship.id == sid).first()
    if not s:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    return s


def sniff(blob: bytes):
    """Real file type from the first bytes (the client's word is not trusted)."""
    if blob[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if blob[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if blob[:4] == b"RIFF" and blob[8:12] == b"WEBP":
        return "image/webp"
    return None


@router.get("/{sid}")
def get_image(sid: str, db: Session = Depends(get_db)):
    try:
        uuid.UUID(sid)
    except ValueError:
        raise HTTPException(status_code=404, detail="No image")
    row = db.query(ScholarshipImage).filter(ScholarshipImage.scholarship_id == sid).first()
    if not row:
        raise HTTPException(status_code=404, detail="No image")
    return Response(
        content=bytes(row.data), media_type=row.content_type,
        headers={"Cache-Control": "public, max-age=604800"},  # the link carries ?v=, so a new picture gets a new link
    )


@router.put("/{sid}")
def upload_image(sid: str, payload: UploadIn, db: Session = Depends(get_db), _admin: User = Depends(get_current_admin)):
    s = _scholarship(db, sid)
    raw = payload.data.split(",", 1)[-1].strip()  # tolerate a data: prefix
    if len(raw) > MAX_BYTES * 4 // 3 + 16:
        raise HTTPException(status_code=413, detail="That picture is too large. Choose one under 5 MB.")
    try:
        blob = base64.b64decode(raw, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=400, detail="The picture could not be read.")
    if not blob or len(blob) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="That picture is too large. Choose one under 5 MB.")
    ctype = sniff(blob)
    if not ctype:
        raise HTTPException(status_code=400, detail="Use a JPG, PNG or WebP picture.")
    row = db.query(ScholarshipImage).filter(ScholarshipImage.scholarship_id == sid).first()
    if row:
        row.content_type, row.data = ctype, blob
    else:
        db.add(ScholarshipImage(scholarship_id=sid, content_type=ctype, data=blob))
    s.image_url = f"/scholarship-image/{sid}?v={int(time.time())}"
    db.commit()
    return {"ok": True, "image_url": s.image_url}


@router.put("/{sid}/link")
def set_link(sid: str, payload: LinkIn, db: Session = Depends(get_db), _admin: User = Depends(get_current_admin)):
    s = _scholarship(db, sid)
    url = (payload.url or "").strip()
    if not url.lower().startswith("https://") or len(url) > 600 or " " in url:
        raise HTTPException(status_code=400, detail="Use a full https:// image link.")
    db.query(ScholarshipImage).filter(ScholarshipImage.scholarship_id == sid).delete()
    s.image_url = url
    db.commit()
    return {"ok": True, "image_url": s.image_url}


@router.delete("/{sid}")
def remove_image(sid: str, db: Session = Depends(get_db), _admin: User = Depends(get_current_admin)):
    s = _scholarship(db, sid)
    db.query(ScholarshipImage).filter(ScholarshipImage.scholarship_id == sid).delete()
    s.image_url = None
    db.commit()
    return {"ok": True}
