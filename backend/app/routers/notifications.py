import logging
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_current_user_optional
from app.models import User
from app.models_push import PushToken
from app.services.push import send_test

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/notifications", tags=["notifications"])

_nullable_done = False


def _allow_visitors(db: Session) -> None:
    """Older databases require a user on every token. Lets visitors without an account register too (runs once)."""
    global _nullable_done
    if _nullable_done:
        return
    try:
        db.execute(text("ALTER TABLE push_tokens ALTER COLUMN user_id DROP NOT NULL"))
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("could not relax push_tokens.user_id")
    _nullable_done = True


class TokenIn(BaseModel):
    token: str
    platform: Optional[str] = None


def _valid(token: str) -> str:
    token = (token or "").strip()
    if len(token) > 200 or not token.startswith(("ExponentPushToken[", "ExpoPushToken[")):
        raise HTTPException(status_code=400, detail="That isn't a valid push token.")
    return token


def _save(db: Session, token: str, platform: Optional[str], user_id: Optional[str]) -> None:
    row = db.query(PushToken).filter(PushToken.token == token).first()
    if row:
        if user_id:
            row.user_id = user_id  # a device that signs in follows the new login; a visitor never unlinks one
        row.enabled = True
        row.platform = platform
        row.updated_at = datetime.utcnow()
    else:
        db.add(PushToken(user_id=user_id, token=token, platform=platform))
    db.commit()


@router.post("/token", status_code=204)
def register_token(
    payload: TokenIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _save(db, _valid(payload.token), payload.platform, str(current_user.id))
    return None


@router.post("/device", status_code=204)
def register_device(
    payload: TokenIn,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """No account needed. If the app is signed in the device is linked to that user, otherwise it is anonymous."""
    _allow_visitors(db)
    _save(db, _valid(payload.token), payload.platform, str(current_user.id) if current_user else None)
    return None


@router.post("/token/disable", status_code=204)
def disable_token(
    payload: TokenIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(PushToken)
        .filter(PushToken.token == payload.token.strip(), PushToken.user_id == str(current_user.id))
        .first()
    )
    if row:
        row.enabled = False
        row.updated_at = datetime.utcnow()
        db.commit()
    return None


@router.post("/device/disable", status_code=204)
def disable_device(payload: TokenIn, db: Session = Depends(get_db)):
    """Turns notifications off for this device (knowing the device's own token is the proof)."""
    row = db.query(PushToken).filter(PushToken.token == payload.token.strip()).first()
    if row:
        row.enabled = False
        row.updated_at = datetime.utcnow()
        db.commit()
    return None


@router.post("/test")
def test_notification(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return {"sent": send_test(db, str(current_user.id))}
