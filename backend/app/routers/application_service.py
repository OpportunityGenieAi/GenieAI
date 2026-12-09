"""One-week application service: verify the Google Play payment, collect the form + documents, email the team."""
import logging
import os
import secrets
from datetime import datetime
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import User
from app.models_appservice import ApplicationFile, ApplicationRequest
from app.routers.consultations import _acknowledge, _verify_with_google  # same Google Play checks as consultations
from app.services import mailer
from app.services.consult_utils import clean, decode_upload, valid_email
from app.services.play_billing import PlayBillingError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/application-service", tags=["application-service"])

PRODUCT = os.environ.get("APPLICATION_PRODUCT", "application_week")
NOTIFY_TO = os.environ.get("CONSULT_NOTIFY_EMAIL", "info@opportunitygenie.org")
PAGE = Path(__file__).resolve().parent.parent / "pages" / "application_upload.html"
KINDS = {"cv": "CV / Resume", "motivation": "Motivation letter", "sop": "Statement of purpose",
         "language": "IELTS / TOEFL certificate", "other": "Other document"}


class VerifyIn(BaseModel):
    purchase_token: str
    product_id: str


class FormIn(BaseModel):
    full_name: str
    email: str
    age: str
    country: str
    education_level: str
    study_interest: str
    scholarships_interested: str
    ielts_score: str = ""
    toefl_score: str = ""
    message: str = ""


class UploadIn(BaseModel):
    kind: str
    filename: str
    data: str  # base64


def _files(db: Session, rid: str) -> List[ApplicationFile]:
    return db.query(ApplicationFile).filter(ApplicationFile.request_id == rid).order_by(ApplicationFile.created_at).all()


def _file_out(f: ApplicationFile) -> dict:
    return {"id": f.id, "kind": f.kind, "filename": f.filename, "size": f.size}


def _out(db: Session, r: ApplicationRequest) -> dict:
    return {
        "id": r.id, "status": r.status, "upload_token": r.upload_token,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "files": [_file_out(f) for f in _files(db, r.id)],
    }


# ---------- app endpoints ----------
@router.post("/verify")
def verify(payload: VerifyIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    token = payload.purchase_token.strip()
    product = payload.product_id.strip()
    if not token or len(token) > 2000 or product != PRODUCT:
        raise HTTPException(status_code=400, detail="That purchase isn't recognised.")

    existing = db.query(ApplicationRequest).filter(ApplicationRequest.purchase_token == token).first()
    if existing:
        if existing.user_id != str(user.id):
            raise HTTPException(status_code=409, detail="That purchase belongs to another account.")
        return _out(db, existing)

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

    r = ApplicationRequest(
        user_id=str(user.id), product_id=product, purchase_token=token, order_id=data.get("orderId"),
        upload_token=secrets.token_urlsafe(24), status="paid", is_test=data.get("purchaseType") == 0,
        email=user.email, full_name=user.name,
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return _out(db, r)


@router.get("/mine")
def mine(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = (
        db.query(ApplicationRequest).filter(ApplicationRequest.user_id == str(user.id))
        .order_by(ApplicationRequest.created_at.desc()).limit(20).all()
    )
    return [_out(db, r) for r in rows]


def _owned(db: Session, rid: str, user: User) -> ApplicationRequest:
    r = db.query(ApplicationRequest).filter(ApplicationRequest.id == rid, ApplicationRequest.user_id == str(user.id)).first()
    if not r:
        raise HTTPException(status_code=404, detail="Request not found.")
    return r


@router.post("/{rid}/submit")
def submit(rid: str, form: FormIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    r = _owned(db, rid, user)
    if r.status == "submitted":
        raise HTTPException(status_code=409, detail="Your details were already sent.")

    r.full_name = clean(form.full_name, 120)
    r.email = clean(form.email, 254).lower()
    r.country = clean(form.country, 80)
    r.education_level = clean(form.education_level, 60)
    r.study_interest = clean(form.study_interest, 400)
    r.scholarships_interested = clean(form.scholarships_interested, 2000)
    r.ielts_score = clean(form.ielts_score, 60)
    r.toefl_score = clean(form.toefl_score, 60)
    r.message = clean(form.message, 2000)
    try:
        age = int(clean(form.age, 3))
    except ValueError:
        age = 0
    if not 14 <= age <= 90:
        raise HTTPException(status_code=400, detail="Please enter your age as a number.")
    r.age = age

    missing = [n for n, v in [("name", r.full_name), ("country", r.country), ("level of education", r.education_level),
                              ("what you want to study", r.study_interest),
                              ("scholarships you are interested in", r.scholarships_interested)] if not v]
    if missing:
        raise HTTPException(status_code=400, detail="Please fill in: " + ", ".join(missing) + ".")
    if not valid_email(r.email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    files = _files(db, r.id)
    if not any(f.kind == "cv" for f in files):
        raise HTTPException(status_code=400, detail="Please attach your CV before you send your details.")

    r.status = "submitted"
    r.submitted_at = datetime.utcnow()
    db.commit()  # saved first, so nothing is lost if email fails

    docs = "\n".join(f"- {KINDS.get(f.kind, f.kind)}: {f.filename}" for f in files) or "none"
    body = (
        f"NEW ONE-WEEK APPLICATION SERVICE REQUEST (paid via Google Play)\n"
        f"Order: {r.order_id or '-'}{'  [TEST PURCHASE]' if r.is_test else ''}\n\n"
        f"Name: {r.full_name}\nEmail: {r.email}\nAge: {r.age}\nCountry: {r.country}\n"
        f"Level of education: {r.education_level}\nWants to study: {r.study_interest}\n\n"
        f"Scholarships interested in:\n{r.scholarships_interested}\n\n"
        f"IELTS: {r.ielts_score or '-'}\nTOEFL: {r.toefl_score or '-'}\n\n"
        f"Message:\n{r.message or '-'}\n\nDocuments:\n{docs}\n\nRequest id: {r.id}\n"
    )
    sent = mailer.send_mail(
        [NOTIFY_TO], f"Application service - {r.full_name}", body,
        attachments=[(f"{f.kind}-{f.filename}", f.content_type, bytes(f.data)) for f in files], reply_to=r.email,
    )
    mailer.send_mail(
        [r.email], "We received your application request - OpportunityGenie",
        f"Hi {r.full_name.split(' ')[0]},\n\nThank you. We have received your details and documents for the "
        "One-Week Application Service.\n\n"
        "What happens next:\n"
        "1. We review your profile and documents and note the scholarships you qualify for.\n"
        "2. We email you that list within the first days of your week, and you tell us which ones to apply for.\n"
        "3. We prepare and submit those applications with you and send you a summary.\n\n"
        "Please never send us your passwords. If we need anything else, we will ask by email.\n"
        "We cannot promise that a scholarship will be awarded, and fees charged by scholarship providers are not included.\n\n"
        "Reply to this email any time.\n\nWarm regards,\nThe OpportunityGenie team\n",
    )
    if sent:
        r.email_sent = True
        db.commit()
    return {"ok": True, "email_sent": sent}


# ---------- document upload (opened in the phone's browser, secured by a one-time token) ----------
def _by_token(db: Session, token: str) -> ApplicationRequest:
    r = db.query(ApplicationRequest).filter(ApplicationRequest.upload_token == token).first()
    if not r or r.status == "submitted":
        raise HTTPException(status_code=404, detail="This upload link is no longer active.")
    return r


@router.get("/upload-page", response_class=HTMLResponse)
def upload_page():
    return HTMLResponse(PAGE.read_text(encoding="utf-8"), headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"})


@router.get("/upload/{token}")
def upload_list(token: str, db: Session = Depends(get_db)):
    r = _by_token(db, token)
    return {"files": [_file_out(f) for f in _files(db, r.id)]}


@router.post("/upload/{token}")
def upload_add(token: str, payload: UploadIn, db: Session = Depends(get_db)):
    r = _by_token(db, token)
    if payload.kind not in KINDS:
        raise HTTPException(status_code=400, detail="Unknown document type.")
    if len(payload.data) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Each file must be 5 MB or smaller.")
    parsed, err = decode_upload(payload.filename, payload.data)
    if err:
        raise HTTPException(status_code=400, detail=err)
    name, ctype, data = parsed
    for old in db.query(ApplicationFile).filter(ApplicationFile.request_id == r.id, ApplicationFile.kind == payload.kind).all():
        db.delete(old)  # one document per type: a new upload replaces the old one
    db.add(ApplicationFile(request_id=r.id, kind=payload.kind, filename=name, content_type=ctype, size=len(data), data=data))
    db.commit()
    return upload_list(token, db)


@router.delete("/upload/{token}/{file_id}")
def upload_remove(token: str, file_id: str, db: Session = Depends(get_db)):
    r = _by_token(db, token)
    f = db.query(ApplicationFile).filter(ApplicationFile.id == file_id, ApplicationFile.request_id == r.id).first()
    if f:
        db.delete(f)
        db.commit()
    return upload_list(token, db)


# ---------- admin ----------
@router.get("/admin/all")
def admin_all(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not getattr(user, "is_admin", False):
        raise HTTPException(status_code=403, detail="Admins only.")
    rows = db.query(ApplicationRequest).order_by(ApplicationRequest.created_at.desc()).limit(200).all()
    return [
        {"id": r.id, "status": r.status, "name": r.full_name, "email": r.email, "country": r.country,
         "level": r.education_level, "email_sent": r.email_sent, "is_test": r.is_test,
         "submitted_at": r.submitted_at.isoformat() if r.submitted_at else None}
        for r in rows
    ]
