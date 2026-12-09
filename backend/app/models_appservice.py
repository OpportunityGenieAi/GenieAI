"""One-week application service: paid requests and the documents attached to them."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, LargeBinary, String, Text
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base
from app.models import gen_uuid


class ApplicationRequest(Base):
    __tablename__ = "application_requests"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(String, nullable=False)
    purchase_token = Column(String, unique=True, nullable=False, index=True)
    order_id = Column(String, nullable=True)
    upload_token = Column(String, unique=True, nullable=False, index=True)
    status = Column(String, nullable=False, default="paid")  # paid -> submitted
    is_test = Column(Boolean, default=False, nullable=False)

    full_name = Column(String, nullable=True)
    email = Column(String, nullable=True)
    age = Column(Integer, nullable=True)
    country = Column(String, nullable=True)
    education_level = Column(String, nullable=True)
    study_interest = Column(Text, nullable=True)
    scholarships_interested = Column(Text, nullable=True)
    ielts_score = Column(String, nullable=True)
    toefl_score = Column(String, nullable=True)
    message = Column(Text, nullable=True)

    email_sent = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    submitted_at = Column(DateTime, nullable=True)


class ApplicationFile(Base):
    __tablename__ = "application_files"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    request_id = Column(
        UUID(as_uuid=False), ForeignKey("application_requests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    kind = Column(String, nullable=False)  # cv | motivation | sop | language | other
    filename = Column(String, nullable=False)
    content_type = Column(String, nullable=False)
    size = Column(Integer, nullable=False)
    data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
