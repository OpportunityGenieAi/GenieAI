"""Home screen: how many times each scholarship's page has been opened (drives "Popular")."""
from sqlalchemy import Column, ForeignKey, Integer
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class ScholarshipView(Base):
    __tablename__ = "scholarship_views"

    scholarship_id = Column(UUID(as_uuid=False), ForeignKey("scholarships.id", ondelete="CASCADE"), primary_key=True)
    views = Column(Integer, nullable=False, default=0, server_default="0")
