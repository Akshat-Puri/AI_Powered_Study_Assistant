# ──────────────────────────────────────────────
# Route Helpers — Shared utilities for route handlers
# ──────────────────────────────────────────────
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from fastapi import HTTPException

from app.src.models.models import ChatSession, generate_uuid


async def resolve_or_create_session(
    *,
    db: AsyncSession,
    session_id: str | None,
    user_id: str | None,
    guest_mode: bool,
    title: str,
) -> tuple[str, list[dict]]:
    """
    Resolve an existing session or create a new one.

    Returns (session_id, existing_messages).
    """
    existing_messages: list[dict] = []

    if guest_mode:
        if not session_id:
            session_id = f"guest-{generate_uuid()}"
        return session_id, existing_messages

    if session_id:
        stmt = (
            select(ChatSession)
            .options(selectinload(ChatSession.messages))
            .where(ChatSession.id == session_id)
        )
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")
        existing_messages = [
            {"role": m.role, "content": m.content} for m in session.messages
        ]
        return session_id, existing_messages

    # Create new session
    session = ChatSession(title=title, user_id=user_id)
    db.add(session)
    await db.flush()
    return session.id, existing_messages


async def load_session_messages(db: AsyncSession, session_id: str) -> tuple[ChatSession, list[dict]]:
    """Load a session with its messages, raise 404 if not found."""
    stmt = (
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.id == session_id)
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    messages = [{"role": m.role, "content": m.content} for m in session.messages]
    return session, messages
