"""Institution pictures uploaded by the admin (stored in the database, so they survive redeploys)."""
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, LargeBinary, String
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class ScholarshipImage(Base):
    __tablename__ = "scholarship_images"

    scholarship_id = Column(UUID(as_uuid=False), ForeignKey("scholarships.id", ondelete="CASCADE"), primary_key=True)
    content_type = Column(String, nullable=False)
    data = Column(LargeBinary, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow)
