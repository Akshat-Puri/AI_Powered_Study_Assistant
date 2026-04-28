# ──────────────────────────────────────────────
# Session Routes — /sessions CRUD
# ──────────────────────────────────────────────
from __future__ import annotations

import json
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.src.models.database import get_db
from app.src.models.models import ChatSession
from app.src.models.schemas import SessionSummary, SessionDetail

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/sessions", response_model=List[SessionSummary])
async def list_sessions(
    user_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """List all chat sessions for a user."""
    stmt = select(ChatSession).order_by(ChatSession.updated_at.desc())
    if user_id:
        stmt = stmt.where(ChatSession.user_id == user_id)
    else:
        return []
    result = await db.execute(stmt)
    sessions = result.scalars().all()
    return [
        SessionSummary(
            id=s.id,
            title=s.title,
            created_at=s.created_at.isoformat() if s.created_at else "",
            updated_at=s.updated_at.isoformat() if s.updated_at else "",
        )
        for s in sessions
    ]


@router.get("/sessions/{session_id}", response_model=SessionDetail)
async def get_session(session_id: str, db: AsyncSession = Depends(get_db)):
    """Get a single session with messages."""
    stmt = (
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.id == session_id)
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    messages = []
    for m in session.messages:
        msg_dict = {"role": m.role, "content": m.content}
        if m.metadata_json:
            try:
                msg_dict["metadata"] = json.loads(m.metadata_json)
            except json.JSONDecodeError:
                pass
        messages.append(msg_dict)

    return SessionDetail(id=session.id, title=session.title, messages=messages)


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a session and all its messages."""
    stmt = select(ChatSession).where(ChatSession.id == session_id)
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    await db.delete(session)
    await db.commit()
    return {"ok": True}
