"""Sends push notifications through Expo's push service, within Expo's limits.

Expo allows 600 notifications per second per project and answers 429 when that is exceeded.
Every batch therefore reserves its share of a global per-second budget (shared by all broadcasts running at once),
and a 429 or a server error is retried with a wait instead of being dropped.
"""
import logging
import threading
import time

import httpx

from app.database import SessionLocal
from app.models import AcademicProfile, GpaProfile, Scholarship
from app.models_push import PushToken
from app.services.match_engine import compute_match_score

logger = logging.getLogger(__name__)

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
MIN_FIT = 50          # students with a saved profile only get scholarships that fit at least this much
BATCH_SIZE = 100      # Expo accepts at most 100 messages per request
MAX_PER_SECOND = 400  # stay well under Expo's 600 per second
MAX_ATTEMPTS = 6

_pace_lock = threading.Lock()
_next_free = 0.0


def _pace(n: int) -> None:
    """Waits until this batch fits in the per-second budget. Shared by every broadcast in this process."""
    global _next_free
    with _pace_lock:
        now = time.monotonic()
        start = max(now, _next_free)
        _next_free = start + n / MAX_PER_SECOND
    if start > now:
        time.sleep(start - now)


def _retry_wait(resp, attempt: int) -> float:
    try:
        header = float(resp.headers.get("retry-after", ""))
    except (TypeError, ValueError):
        header = 0.0
    return min(max(header, 2.0 ** attempt), 60.0)


def _post_batch(client: httpx.Client, chunk: list[dict]):
    """Posts one batch. Returns the tickets, or None if it could not be delivered after retries."""
    for attempt in range(MAX_ATTEMPTS):
        _pace(len(chunk))
        try:
            resp = client.post(
                EXPO_PUSH_URL,
                json=chunk,
                headers={"accept": "application/json", "content-type": "application/json"},
            )
        except httpx.HTTPError as exc:
            logger.warning("Expo push request failed (try %s): %s", attempt + 1, exc)
            time.sleep(min(2.0 ** attempt, 30.0))
            continue
        if resp.status_code == 200:
            return resp.json().get("data", [])
        if resp.status_code == 429 or resp.status_code >= 500:
            wait = _retry_wait(resp, attempt)
            logger.warning("Expo push %s, waiting %.0fs before retry %s", resp.status_code, wait, attempt + 1)
            time.sleep(wait)
            continue
        logger.warning("Expo push error %s: %s", resp.status_code, resp.text[:300])
        return None  # a 4xx other than 429 will not get better by retrying
    logger.error("Expo push batch of %s gave up after %s tries", len(chunk), MAX_ATTEMPTS)
    return None


def _send_batches(db, messages: list[dict]) -> int:
    """Posts messages to Expo in paced batches and removes tokens Expo says are dead."""
    dead: list[str] = []
    sent = 0
    failed = 0
    with httpx.Client(timeout=20.0) as client:
        for i in range(0, len(messages), BATCH_SIZE):
            chunk = messages[i:i + BATCH_SIZE]
            tickets = _post_batch(client, chunk)
            if tickets is None:
                failed += len(chunk)
                continue
            for msg, ticket in zip(chunk, tickets):
                if ticket.get("status") == "ok":
                    sent += 1
                elif (ticket.get("details") or {}).get("error") == "DeviceNotRegistered":
                    dead.append(msg["to"])
    if dead:
        db.query(PushToken).filter(PushToken.token.in_(dead)).delete(synchronize_session=False)
        db.commit()
    if failed:
        logger.error("Push: %s message(s) could not be delivered", failed)
    return sent


def notify_new_scholarship(scholarship_id: str) -> None:
    """Runs in the background after an admin adds a scholarship."""
    db = SessionLocal()
    try:
        s = db.query(Scholarship).filter(Scholarship.id == scholarship_id).first()
        if not s:
            return
        rows = db.query(PushToken).filter(PushToken.enabled.is_(True)).all()
        if not rows:
            return

        user_ids = list({str(r.user_id) for r in rows if r.user_id})
        gpas = {str(g.user_id): g for g in db.query(GpaProfile).filter(GpaProfile.user_id.in_(user_ids)).all()} if user_ids else {}
        acads = {str(a.user_id): a for a in db.query(AcademicProfile).filter(AcademicProfile.user_id.in_(user_ids)).all()} if user_ids else {}

        title = f"New scholarship: {s.name}"[:100]
        base = " · ".join(x for x in (s.provider, s.country, s.level) if x)
        messages: list[dict] = []
        for r in rows:
            uid = str(r.user_id) if r.user_id else None
            g, a = (gpas.get(uid), acads.get(uid)) if uid else (None, None)
            if g and a:
                try:
                    score = int(round(compute_match_score(s, g, a)["score"]))
                except Exception:
                    continue
                if score < MIN_FIT:
                    continue
                body = f"{score}% match with your profile · {base}"
            else:
                body = base or "Tap to see the details."
            messages.append({
                "to": r.token,
                "title": title,
                "body": body[:178],
                "sound": "default",
                "channelId": "default",
                "data": {"type": "scholarship", "scholarshipId": str(s.id)},
            })

        sent = _send_batches(db, messages) if messages else 0
        logger.info("New-scholarship push for %s: %s of %s tokens notified", s.id, sent, len(rows))
    except Exception:
        logger.exception("notify_new_scholarship failed")
    finally:
        db.close()


def send_test(db, user_id: str) -> int:
    rows = db.query(PushToken).filter(PushToken.user_id == user_id, PushToken.enabled.is_(True)).all()
    return _send_test_rows(db, rows)


def send_test_token(db, token: str) -> int:
    rows = db.query(PushToken).filter(PushToken.token == token, PushToken.enabled.is_(True)).all()
    return _send_test_rows(db, rows)


def _send_test_rows(db, rows) -> int:
    messages = [
        {
            "to": r.token,
            "title": "Notifications are on",
            "body": "You'll get a message here when a new scholarship is added.",
            "sound": "default",
            "channelId": "default",
            "data": {"type": "test"},
        }
        for r in rows
    ]
    return _send_batches(db, messages) if messages else 0
