"""Request Info page data and the Premium "Check Eligibility" scan."""
import hashlib
import json
import logging
import re
import time
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_premium
from app.models import AcademicProfile, GpaProfile, Scholarship, User
from app.services.match_engine import compute_match_score

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/scholarship-info", tags=["scholarship-info"])

_HITS: dict = {}     # user id -> request times (keeps the AI quota safe)
_CACHE: dict = {}    # (user, scholarship, profile hash) -> (time, result)
MAX_SCANS, WINDOW, CACHE_SECONDS = 8, 600, 600


def _get(db: Session, sid: str) -> Scholarship:
    try:
        uuid.UUID(sid)
    except ValueError:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    s = db.query(Scholarship).filter(Scholarship.id == sid).first()
    if not s:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    return s


@router.get("/{sid}")
def scholarship_info(sid: str, db: Session = Depends(get_db)):
    s = _get(db, sid)
    return {
        "id": s.id, "name": s.name, "provider": s.provider, "country": s.country, "level": s.level,
        "field": s.field, "funding": s.funding, "funding_amount": getattr(s, "funding_amount", None),
        "deadline_window": s.deadline_window,
        "deadline_date": s.deadline_date.isoformat() if s.deadline_date else None,
        "official_link": s.official_link, "blurb": s.blurb, "tags": s.tags or [],
        "details": getattr(s, "details", None),
    }


ELIGIBILITY_SYSTEM = """You are the OpportunityGenie scholarship advisor. Compare ONE student's profile with ONE scholarship's published requirements and estimate how well the student fits.

Rules:
- The score (0-100) measures fit with the published requirements, not the chance of being selected. Never promise or predict a scholarship, admission or visa outcome.
- Only judge what the data shows. If a requirement cannot be checked from the profile (for example a reference letter or a country rule you were not told), say it must be confirmed instead of guessing.
- Check, where relevant: degree level, field of study, nationality or country rules, language score, work experience, GPA, documents (CV, statement of purpose, recommendation letters), research or leadership.
- Be specific to this scholarship. Name its actual requirements. No generic advice.
- Honest but encouraging: weaknesses are "areas to strengthen".
- Never suggest inventing experience, publications or achievements.

Reply with JSON only, no markdown, in exactly this shape:
{"score": 0-100 integer, "verdict": "strong" | "good" | "partial" | "low", "summary": "one or two sentences", "strengths": ["..."], "gaps": ["..."], "advice": ["..."]}
Use at most 4 items in each list, each under 28 words. 'verdict': strong >= 80, good 60-79, partial 40-59, low < 40."""


def _profile_text(gpa: Optional[GpaProfile], acad: Optional[AcademicProfile]) -> str:
    lines = []
    if gpa:
        lines.append(f"GPA: {gpa.gpa} (about {gpa.percent}% / {gpa.ects} ECTS, system: {gpa.system_label})")
    if acad:
        lines += [
            f"Degree level applying for: {acad.level}", f"Field: {acad.field or 'not given'}",
            f"Nationality: {acad.nationality or 'not given'}",
            f"IELTS: {acad.ielts if acad.ielts is not None else 'not provided'}",
            f"Work experience (years): {acad.work_years}", f"Publications: {acad.publications}",
            f"Leadership: {acad.leadership}", f"Volunteering: {acad.volunteering}",
            f"Has CV: {'yes' if acad.has_cv else 'no'}",
            f"Has statement of purpose: {'yes' if acad.has_sop else 'no'}",
            f"Has recommendation letters: {'yes' if acad.has_recommendation_letters else 'no'}",
        ]
    return "\n".join(lines)


def _verdict(score: int) -> str:
    return "strong" if score >= 80 else "good" if score >= 60 else "partial" if score >= 40 else "low"


def _clean_list(value, limit=4):
    if not isinstance(value, list):
        return []
    return [str(x).strip()[:220] for x in value if str(x).strip()][:limit]


def _parse(text: str, fallback_score: int) -> dict:
    try:
        data = json.loads(text[text.index("{"): text.rindex("}") + 1])
        score = max(0, min(100, int(round(float(data.get("score"))))))
        verdict = data.get("verdict") if data.get("verdict") in ("strong", "good", "partial", "low") else _verdict(score)
        return {
            "score": score, "verdict": verdict, "summary": str(data.get("summary", "")).strip()[:400],
            "strengths": _clean_list(data.get("strengths")), "gaps": _clean_list(data.get("gaps")),
            "advice": _clean_list(data.get("advice")),
        }
    except Exception:
        logger.warning("Eligibility reply was not valid JSON: %s", text[:300])
        return {
            "score": fallback_score, "verdict": _verdict(fallback_score),
            "summary": "Here is a quick estimate from your profile. Open the AI Advisor chat for a detailed review.",
            "strengths": [], "gaps": [], "advice": ["Confirm every requirement on the official website before you apply."],
        }


@router.post("/{sid}/eligibility")
def check_eligibility(sid: str, db: Session = Depends(get_db), user: User = Depends(require_premium)):
    from app.routers.advisor import _generate  # reuse the advisor's model setup (Gemini / Claude)

    s = _get(db, sid)
    gpa = db.query(GpaProfile).filter(GpaProfile.user_id == user.id).first()
    acad = db.query(AcademicProfile).filter(AcademicProfile.user_id == user.id).first()
    if not gpa and not acad:
        raise HTTPException(status_code=400, detail="Add your GPA and academic details in your Profile first, so the Advisor can check your eligibility.")

    now = time.time()
    hits = [t for t in _HITS.get(user.id, []) if now - t < WINDOW]
    if len(hits) >= MAX_SCANS:
        raise HTTPException(status_code=429, detail="You've run several checks in a row. Please try again in a few minutes.")

    profile = _profile_text(gpa, acad)
    key = (user.id, s.id, hashlib.sha1(profile.encode()).hexdigest())
    cached = _CACHE.get(key)
    if cached and now - cached[0] < CACHE_SECONDS:
        return cached[1]

    match = compute_match_score(s, gpa, acad)
    base = int(match.get("score", 50)) if isinstance(match, dict) else 50
    details = getattr(s, "details", None) or {}
    prompt = (
        f"SCHOLARSHIP\nName: {s.name}\nProvider: {s.provider}\nCountry: {s.country}\nLevel: {s.level}\n"
        f"Field: {s.field}\nFunding: {s.funding}\nDeadline: {s.deadline_window}\nDescription: {s.blurb}\n"
        f"Detailed requirements (JSON, may be empty): {json.dumps(details)[:6000]}\n\n"
        f"STUDENT PROFILE\n{profile}\n\n"
        f"The app's own profile-to-scholarship match score is {base}/100. Use it as one input, not the answer."
    )
    hits.append(now)
    _HITS[user.id] = hits
    text = _generate(db, ELIGIBILITY_SYSTEM, [{"role": "user", "content": prompt}], 900)
    result = _parse(text, base)
    result["scholarship"] = s.name
    _CACHE[key] = (now, result)
    return result


# ---- Admin: write the Request Info details by hand ---------------------------------------
from pydantic import BaseModel  # noqa: E402
from app.deps import get_current_admin  # noqa: E402


class DetailsIn(BaseModel):
    intro: str = ""
    disciplines: list = []
    funding: str = ""
    period: str = ""
    fee: str = ""
    academic: str = ""
    language: list = []
    interview: str = "Not confirmed"
    documents: list = []
    process: list = []
    crucial: list = []
    confidence: str = "high"


def clean_details(data: dict) -> Optional[dict]:
    """Tidy admin input. Returns None when everything is empty (clears the details)."""
    def lst(v, n, m=260):
        return [str(x).strip()[:m] for x in v if str(x).strip()][:n] if isinstance(v, list) else []

    lang = []
    for r in data.get("language") or []:
        if isinstance(r, dict) and str(r.get("test", "")).strip():
            lang.append({"test": str(r["test"]).strip()[:40], "score": str(r.get("score", "")).strip()[:40]})
    out = {
        "intro": str(data.get("intro", "")).strip()[:900],
        "disciplines": lst(data.get("disciplines"), 12, 60),
        "funding": str(data.get("funding", "")).strip()[:700],
        "period": str(data.get("period", "")).strip()[:300],
        "fee": str(data.get("fee", "")).strip()[:200],
        "academic": str(data.get("academic", "")).strip()[:1200],
        "language": lang[:8],
        "interview": str(data.get("interview", "Not confirmed")).strip()[:30] or "Not confirmed",
        "documents": lst(data.get("documents"), 15),
        "process": lst(data.get("process"), 12),
        "crucial": lst(data.get("crucial"), 8),
        "confidence": data.get("confidence") if data.get("confidence") in ("high", "medium", "low") else "high",
    }
    has_content = any(out[k] for k in ("intro", "disciplines", "funding", "period", "fee", "academic",
                                       "language", "documents", "process", "crucial"))
    if not has_content:
        return None
    from datetime import date
    out["updated"] = date.today().isoformat()
    out["manual"] = True   # written by an admin: the AI generator will never overwrite it
    return out


@router.put("/{sid}/details")
def save_details(sid: str, payload: DetailsIn, db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    s = _get(db, sid)
    s.details = clean_details(payload.model_dump())
    db.commit()
    return {"ok": True, "details": s.details}
