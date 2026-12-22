from fastapi import APIRouter, Depends

from app.deps import get_current_admin
from app.models import User
from app.services.reminders import run_deadline_reminders

router = APIRouter(prefix="/reminders", tags=["reminders"])


@router.post("/run")
def run_now(dry_run: bool = True, _admin: User = Depends(get_current_admin)):
    """Admin only. dry_run=true (default) only counts what would be sent; dry_run=false sends it now."""
    return run_deadline_reminders(dry_run=dry_run)
