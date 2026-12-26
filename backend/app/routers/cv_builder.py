"""Genie Europass CV Builder: templates, one-time $1.99 Google Play payment, tailored PDF/DOCX generation."""
import base64
import copy
import logging
import os
import secrets
from datetime import datetime, timedelta
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_current_user_optional
from app.models import User
from app.models_cv import CvDocument, CvOrder
from app.routers.consultations import _acknowledge, _verify_with_google  # same Google Play checks as consultations
from app.services import cv_engine
from app.services.cv_templates import BY_ID, PROFESSIONS, TEMPLATES
from app.services.play_billing import PlayBillingError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/cv", tags=["cv"])

PRODUCT = os.environ.get("CV_PRODUCT", "cv_export")
USES_PER_PURCHASE = int(os.environ.get("CV_USES_PER_PURCHASE", "5"))
LINK_DAYS = 7
# Launch switch: off until CV_PUBLIC=true on Railway. CV_BETA_EMAILS (comma separated) can use it before that.
CV_PUBLIC = os.environ.get("CV_PUBLIC", "").lower() in ("1", "true", "yes")
BETA = {e.strip().lower() for e in os.environ.get("CV_BETA_EMAILS", "").split(",") if e.strip()}


def _allowed(user) -> bool:
    return CV_PUBLIC or (user is not None and str(getattr(user, "email", "") or "").lower() in BETA)
MAX_PHOTO = 1_500_000


class VerifyIn(BaseModel):
    purchase_token: str
    product_id: str


class BuildIn(BaseModel):
    template_id: str
    doc_type: str            # cv | europass | resume
    purpose: Dict[str, Any] = {}   # kind: job|internship|scholarship|other, profession, scholarship_name, scholarship_details
    data: Dict[str, Any]
    format: str = "pdf"      # pdf | docx
    show_photo: bool = False
    order_id: Optional[str] = None


def _tpl(b: BuildIn) -> dict:
    t = BY_ID.get(b.template_id)
    if not t or t["kind"] != b.doc_type:
        raise HTTPException(status_code=400, detail="Please choose a template that matches your document type.")
    if b.format not in ("pdf", "docx"):
        raise HTTPException(status_code=400, detail="Choose PDF or Word.")
    return t


def _prepare(b: BuildIn, tpl: dict):
    data = copy.deepcopy(b.data)
    if len(str(data)) > 400_000:
        raise HTTPException(status_code=413, detail="That is too much text for one CV. Please shorten it.")
    p = data.get("personal") or {}
    if not str(p.get("full_name") or "").strip():
        raise HTTPException(status_code=400, detail="Your full name is required.")
    if not (data.get("education") or []):
        raise HTTPException(status_code=400, detail="Add at least one education entry.")
    data["_photo"] = None
    raw = p.get("photo_b64")
    if b.show_photo and raw and tpl.get("photo"):
        try:
            blob = base64.b64decode(str(raw).split(",")[-1])
        except Exception:
            blob = b""
        if blob and len(blob) <= MAX_PHOTO and (blob[:3] == b"\xff\xd8\xff" or blob[:8] == b"\x89PNG\r\n\x1a\n"):
            data["_photo"] = blob
    purpose = dict(b.purpose or {})
    doc = cv_engine.build_doc(data, b.doc_type, tpl, purpose)
    words, trimmed = cv_engine.fit_to_budget(doc)
    return doc, words, trimmed


@router.get("/enabled")
def enabled(user=Depends(get_current_user_optional)):
    return {"enabled": _allowed(user)}


@router.get("/templates")
def templates():
    return {
        "product_id": PRODUCT, "professions": PROFESSIONS,
        "templates": [{**{k: t[k] for k in ("id", "name", "kind", "layout", "accent")}, "photo": bool(t.get("photo"))} for t in TEMPLATES],
    }


@router.post("/verify")
def verify(payload: VerifyIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not _allowed(user):
        raise HTTPException(status_code=404, detail="Not available yet.")
    token, product = payload.purchase_token.strip(), payload.product_id.strip()
    if not token or len(token) > 2000 or product != PRODUCT:
        raise HTTPException(status_code=400, detail="That purchase isn't recognised.")
    existing = db.query(CvOrder).filter(CvOrder.purchase_token == token).first()
    if existing:
        if existing.user_id != str(user.id):
            raise HTTPException(status_code=409, detail="That purchase belongs to another account.")
        return {"order_id": existing.id, "uses_left": existing.uses_left}
    try:
        data = _verify_with_google(product, token)
    except PlayBillingError as e:
        raise HTTPException(status_code=e.status, detail=e.message)
    if data.get("purchaseState") == 2:
        raise HTTPException(status_code=402, detail="Your payment is still pending. Try again once Google confirms it.")
    if data.get("purchaseState") != 0:
        raise HTTPException(status_code=400, detail="That purchase was cancelled or refunded.")
    if data.get("acknowledgementState") != 1:
        _acknowledge(product, token)
    o = CvOrder(user_id=str(user.id), product_id=product, purchase_token=token, order_id=data.get("orderId"),
                is_test=data.get("purchaseType") == 0, uses_left=USES_PER_PURCHASE)
    db.add(o)
    db.commit()
    db.refresh(o)
    return {"order_id": o.id, "uses_left": o.uses_left}


@router.get("/orders/mine")
def my_orders(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.query(CvOrder).filter(CvOrder.user_id == str(user.id), CvOrder.uses_left > 0).order_by(CvOrder.created_at.desc()).limit(5).all()
    return [{"order_id": o.id, "uses_left": o.uses_left} for o in rows]


@router.post("/check")
def check(b: BuildIn, user: User = Depends(get_current_user)):
    """Free: how long the CV will be, so people can aim for 500-800 words before they pay."""
    tpl = _tpl(b)
    _, words, trimmed = _prepare(b, tpl)
    return {"words": words, "trimmed": trimmed, "min": cv_engine.MIN_WORDS, "max": cv_engine.MAX_WORDS,
            "under_min": words < cv_engine.MIN_WORDS}


@router.post("/generate")
def generate(b: BuildIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not _allowed(user):
        raise HTTPException(status_code=404, detail="Not available yet.")
    if not b.order_id:
        raise HTTPException(status_code=402, detail="Please complete the payment first.")
    order = db.query(CvOrder).filter(CvOrder.id == b.order_id, CvOrder.user_id == str(user.id)).first()
    if not order:
        raise HTTPException(status_code=404, detail="Payment not found for this account.")
    if order.uses_left <= 0:
        raise HTTPException(status_code=402, detail="This payment has been used up. Purchase again to make another CV.")
    tpl = _tpl(b)
    doc, words, trimmed = _prepare(b, tpl)
    try:
        blob = cv_engine.render_pdf(doc, tpl) if b.format == "pdf" else cv_engine.render_docx(doc, tpl)
    except Exception:
        logger.exception("CV render failed")
        raise HTTPException(status_code=500, detail="We couldn't build your document. Please check your entries and try again.")
    safe = "".join(c for c in doc["name"] if c.isalnum() or c in " _-").strip().replace(" ", "_") or "CV"
    kind_name = {"cv": "CV", "europass": "Europass_CV", "resume": "Resume"}[b.doc_type]
    fname = f"{safe}_{kind_name}.{b.format}"
    mime = "application/pdf" if b.format == "pdf" else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    token = secrets.token_urlsafe(32)
    db.add(CvDocument(order_id=order.id, user_id=str(user.id), token=token, filename=fname, mime=mime, data=blob))
    order.uses_left -= 1
    db.commit()
    return {"download_path": f"/cv/download/{token}", "filename": fname, "words": words, "trimmed": trimmed,
            "under_min": words < cv_engine.MIN_WORDS, "uses_left": order.uses_left}


@router.get("/download/{token}")
def download(token: str, db: Session = Depends(get_db)):
    d = db.query(CvDocument).filter(CvDocument.token == token).first()
    if not d or (d.created_at and d.created_at < datetime.utcnow() - timedelta(days=LINK_DAYS)):
        raise HTTPException(status_code=404, detail="This download link has expired. Open the app to generate it again.")
    return Response(content=d.data, media_type=d.mime, headers={
        "Content-Disposition": f'attachment; filename="{d.filename}"', "Cache-Control": "private, no-store"})
