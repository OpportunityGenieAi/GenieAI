"""Genie Europass CV Builder: paid orders (one per Google Play purchase) and the generated files."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, LargeBinary, String
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base
from app.models import gen_uuid


class CvOrder(Base):
    __tablename__ = "cv_orders"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(String, nullable=False)
    purchase_token = Column(String, unique=True, nullable=False, index=True)
    order_id = Column(String, nullable=True)
    is_test = Column(Boolean, default=False, nullable=False)
    uses_left = Column(Integer, nullable=False, default=5)  # re-generate / switch format after paying
    created_at = Column(DateTime, default=datetime.utcnow)


class CvDocument(Base):
    __tablename__ = "cv_documents"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    order_id = Column(UUID(as_uuid=False), ForeignKey("cv_orders.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token = Column(String, unique=True, nullable=False, index=True)
    filename = Column(String, nullable=False)
    mime = Column(String, nullable=False)
    data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
