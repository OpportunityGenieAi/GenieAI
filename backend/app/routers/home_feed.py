"""Home screen data: Popular scholarships, view counting, and scholarships without IELTS."""
import json
import re
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user_optional
from app.models import AcademicProfile, GpaProfile, Scholarship, User
from app.models_home import ScholarshipView
from app.schemas import ScholarshipOut
from app.services.match_engine import compute_match_score

router = APIRouter(prefix="/home", tags=["home"])


class PopularOut(ScholarshipOut):
    views: int = 0


def _with_match(items, db: Session, user: Optional[User]):
    gpa = acad = None
    if user:
        gpa = db.query(GpaProfile).filter(GpaProfile.user_id == user.id).first()
        acad = db.query(AcademicProfile).filter(AcademicProfile.user_id == user.id).first()
    out = []
    for s, views in items:
        o = PopularOut.model_validate(s)
        o.views = int(views or 0)
        if gpa or acad:
            try:
                m = compute_match_score(s, gpa, acad)
                o.match_score, o.match_tier = m["score"], m["tier"]
            except Exception:
                pass
        out.append(o)
    return out


@router.get("/popular", response_model=list[PopularOut])
def popular(
    limit: int = Query(12, ge=1, le=2000),
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    """Most opened first. Until people have opened pages, this falls back to newest first."""
    rows = (
        db.query(Scholarship, ScholarshipView.views)
        .outerjoin(ScholarshipView, ScholarshipView.scholarship_id == Scholarship.id)
        .all()
    )
    rows.sort(key=lambda r: (-(r[1] or 0), -(r[0].created_at.timestamp() if r[0].created_at else 0), r[0].name))
    return _with_match(rows[:limit], db, user)


@router.post("/view/{scholarship_id}")
def count_view(scholarship_id: str, db: Session = Depends(get_db)):
    """The app calls this once per session when someone opens a scholarship."""
    try:
        uuid.UUID(scholarship_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    if not db.query(Scholarship.id).filter(Scholarship.id == scholarship_id).first():
        raise HTTPException(status_code=404, detail="Scholarship not found")
    row = db.query(ScholarshipView).filter(ScholarshipView.scholarship_id == scholarship_id).with_for_update().first()
    if row:
        row.views = (row.views or 0) + 1
    else:
        db.add(ScholarshipView(scholarship_id=scholarship_id, views=1))
    try:
        db.commit()
    except Exception:  # two first-opens at the same moment: the second one just adds to the row
        db.rollback()
        row = db.query(ScholarshipView).filter(ScholarshipView.scholarship_id == scholarship_id).first()
        if row:
            row.views = (row.views or 0) + 1
            db.commit()
    return {"ok": True}


# Phrases that say an English test is NOT needed. "IELTS" must appear in the same phrase.
_NO_IELTS = re.compile(
    r"\b(?:no|without)\s+(?:an?\s+)?(?:valid\s+)?ielts\b"
    r"|\bnot\s+(?:require|requires|required|need|needs|needed)\s+(?:an?\s+)?(?:valid\s+)?ielts\b"
    r"|\b(?:waive[rd]?|waiver|exempt\w*)\s+(?:\w+\s+){0,2}ielts\b"
    r"|\bielts\W+(?:\w+\W+){0,2}?(?:is\s+|are\s+)?(?:not\s+(?:required|needed|necessary|mandatory)|waived|waiver|exempt\w*|optional)\b"
    r"|\bno\s+(?:english|language)\s+(?:test|proficiency|certificate|requirement)s?\s+(?:is\s+|are\s+)?(?:required|needed)\b",
    re.IGNORECASE,
)


def _searchable_text(s: Scholarship) -> str:
    parts = [s.name or "", s.blurb or "", " ".join(s.tags or [])]
    details = getattr(s, "details", None)
    if details:
        try:
            parts.append(json.dumps(details, ensure_ascii=False) if not isinstance(details, str) else details)
        except Exception:
            pass
    return "\n".join(parts)


def no_ielts_text(text: str) -> bool:
    return bool(_NO_IELTS.search(text or ""))


@router.get("/no-ielts", response_model=list[PopularOut])
def without_ielts(
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    """Scholarships whose own text says IELTS is not required / waived. Newest first."""
    rows = (
        db.query(Scholarship, ScholarshipView.views)
        .outerjoin(ScholarshipView, ScholarshipView.scholarship_id == Scholarship.id)
        .order_by(Scholarship.created_at.desc(), Scholarship.name.asc())
        .all()
    )
    hits = [r for r in rows if no_ielts_text(_searchable_text(r[0]))]
    return _with_match(hits, db, user)
