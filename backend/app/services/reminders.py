"""Deadline reminders for scholarships people saved in their Tracker.

- "7d":  the deadline is 3 to 7 days away
- "48h": the deadline is today, tomorrow or the day after (0 to 2 days away)
Each reminder is sent once per person and scholarship. Only scholarships still marked "saved" (not yet applied) count.
Runs in the background once an hour, and only during daytime hours so nobody is woken up.
"""
import logging
import os
import threading
import time
from datetime import date, datetime
from typing import Optional

from app.database import SessionLocal
from app.models import Scholarship, TrackerEntry
from app.models_push import PushToken
from app.models_reminders import DeadlineReminder
from app.services.push import _send_batches

logger = logging.getLogger(__name__)

SEND_FROM_UTC_HOUR = 7    # about 10:00 in East Africa
SEND_UNTIL_UTC_HOUR = 17  # about 20:00 in East Africa
CHECK_EVERY_SECONDS = 3600
FIRST_CHECK_AFTER_SECONDS = 120


def reminder_kind(days_left: int) -> Optional[str]:
    if 0 <= days_left <= 2:
        return "48h"
    if 3 <= days_left <= 7:
        return "7d"
    return None


def build_message(token: str, s, days_left: int) -> dict:
    if days_left <= 0:
        when = "today"
    elif days_left == 1:
        when = "tomorrow"
    else:
        when = f"in {days_left} days"
    title = f"Deadline {when}: {s.name}"[:100]
    detail = " · ".join(x for x in (s.provider, s.country) if x)
    body = f"{detail}. Closes {s.deadline_date:%d %b %Y}. Tap to review and apply."[:178]
    return {
        "to": token,
        "title": title,
        "body": body,
        "sound": "default",
        "channelId": "default",
        "data": {"type": "scholarship", "scholarshipId": str(s.id)},
    }


def run_deadline_reminders(dry_run: bool = False, today: Optional[date] = None) -> dict:
    """Finds due reminders, sends them, records them. Returns counts."""
    today = today or datetime.utcnow().date()
    db = SessionLocal()
    result = {"due": 0, "sent": 0, "skipped_no_device": 0}
    try:
        rows = (
            db.query(TrackerEntry, Scholarship)
            .join(Scholarship, Scholarship.id == TrackerEntry.scholarship_id)
            .filter(TrackerEntry.status == "saved")
            .filter(Scholarship.deadline_date.isnot(None))
            .filter(Scholarship.is_active.is_(True))
            .all()
        )
        due = []
        for entry, s in rows:
            days_left = (s.deadline_date - today).days
            kind = reminder_kind(days_left)
            if kind:
                due.append((str(entry.user_id), s, kind, days_left))
        if not due:
            return result

        user_ids = list({u for u, _, _, _ in due})
        tokens: dict[str, list[str]] = {}
        for t in db.query(PushToken).filter(PushToken.user_id.in_(user_ids), PushToken.enabled.is_(True)).all():
            tokens.setdefault(str(t.user_id), []).append(t.token)
        already = {
            (str(r.user_id), str(r.scholarship_id), r.kind)
            for r in db.query(DeadlineReminder).filter(DeadlineReminder.user_id.in_(user_ids)).all()
        }

        messages: list[dict] = []
        claims: list[DeadlineReminder] = []
        for uid, s, kind, days_left in due:
            if (uid, str(s.id), kind) in already:
                continue
            result["due"] += 1
            if uid not in tokens:
                result["skipped_no_device"] += 1  # not claimed: they get it if they turn notifications on in time
                continue
            for tok in tokens[uid]:
                messages.append(build_message(tok, s, days_left))
            claims.append(DeadlineReminder(user_id=uid, scholarship_id=str(s.id), kind=kind))

        if dry_run or not messages:
            result["would_send"] = len(messages)
            return result

        # Record first: if two copies of the server run at once, only one can claim a reminder.
        try:
            db.add_all(claims)
            db.commit()
        except Exception:
            db.rollback()
            logger.info("reminders: another run claimed these, skipping")
            return result
        result["sent"] = _send_batches(db, messages)
        logger.info("deadline reminders: %s", result)
        return result
    except Exception:
        logger.exception("run_deadline_reminders failed")
        db.rollback()
        return result
    finally:
        db.close()


def _loop() -> None:
    time.sleep(FIRST_CHECK_AFTER_SECONDS)
    while True:
        try:
            hour = datetime.utcnow().hour
            if SEND_FROM_UTC_HOUR <= hour < SEND_UNTIL_UTC_HOUR:
                run_deadline_reminders()
        except Exception:
            logger.exception("reminder loop error")
        time.sleep(CHECK_EVERY_SECONDS)


_started = False


def start_reminder_scheduler() -> None:
    """Called once when the server starts. Set REMINDERS_ENABLED=false in Railway to switch it off."""
    global _started
    if _started or os.getenv("REMINDERS_ENABLED", "true").lower() in ("0", "false", "no"):
        return
    _started = True
    threading.Thread(target=_loop, name="deadline-reminders", daemon=True).start()
    logger.info("deadline reminder scheduler started")
