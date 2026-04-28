# ──────────────────────────────────────────────
# Summary Routes — /sessions/summarize
# ──────────────────────────────────────────────
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.src.models.database import get_db
from app.src.models.schemas import SummaryIn, SummaryOut
from app.src.services.summary_service import summarize_session
from app.routes.helpers import load_session_messages

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/sessions/summarize", response_model=SummaryOut)
async def summarize_session_endpoint(
    payload: SummaryIn,
    db: AsyncSession = Depends(get_db),
):
    """Summarize an entire session into study notes."""
    _session, messages = await load_session_messages(db, payload.session_id)
    summary_text = await summarize_session(
        messages,
        provider=payload.model_provider,
        api_key=payload.api_key,
    )
    return SummaryOut(summary=summary_text)
