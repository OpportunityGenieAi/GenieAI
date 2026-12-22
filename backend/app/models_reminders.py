"""Remembers which deadline reminders were already sent, so nobody gets the same one twice."""
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base
from app.models import gen_uuid


class DeadlineReminder(Base):
    __tablename__ = "deadline_reminders"
    __table_args__ = (UniqueConstraint("user_id", "scholarship_id", "kind", name="uq_deadline_reminder"),)

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    scholarship_id = Column(UUID(as_uuid=False), ForeignKey("scholarships.id", ondelete="CASCADE"), nullable=False, index=True)
    kind = Column(String, nullable=False)  # "7d" or "48h"
    sent_at = Column(DateTime, default=datetime.utcnow)
