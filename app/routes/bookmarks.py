# ──────────────────────────────────────────────
# Bookmark Routes — /bookmarks/*
# ──────────────────────────────────────────────
from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, Depends, Form, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.src.models.database import get_db
from app.src.models.models import ChatSession, Bookmark
from app.src.models.schemas import BookmarkIn, BookmarkItem, BookmarkOut

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/bookmarks")
async def add_bookmark(
    payload: BookmarkIn,
    db: AsyncSession = Depends(get_db),
):
    """Bookmark an AI response."""
    bm = Bookmark(
        session_id=payload.session_id,
        message_id=payload.message_id,
        content=payload.content,
        note=payload.note,
        user_id=payload.user_id,
    )
    db.add(bm)
    await db.commit()
    await db.refresh(bm)
    return {
        "id": bm.id,
        "session_id": bm.session_id,
        "message_id": bm.message_id,
        "content": bm.content,
        "note": bm.note,
        "created_at": bm.created_at.isoformat() if bm.created_at else "",
    }


@router.post("/bookmarks/chat")
async def bookmark_chat(
    session_id: str = Form(...),
    user_id: str = Form(""),
    note: str = Form(""),
    db: AsyncSession = Depends(get_db),
):
    """Bookmark an entire chat session (all messages concatenated)."""
    stmt = (
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.id == session_id)
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Concatenate all messages into a single bookmark content
    lines = []
    for m in session.messages:
        role_label = "You" if m.role == "user" else "Assistant"
        lines.append(f"**{role_label}:** {m.content}")
    full_content = "\n\n---\n\n".join(lines)

    first_msg_id = session.messages[0].id if session.messages else 0

    bm = Bookmark(
        session_id=session_id,
        message_id=first_msg_id,
        content=full_content[:5000],
        note=note or f"Full chat: {session.title}",
        user_id=user_id or None,
    )
    db.add(bm)
    await db.commit()
    await db.refresh(bm)
    return {
        "id": bm.id,
        "session_id": bm.session_id,
        "message_id": bm.message_id,
        "content": bm.content,
        "note": bm.note,
        "created_at": bm.created_at.isoformat() if bm.created_at else "",
    }


@router.get("/bookmarks", response_model=BookmarkOut)
async def list_bookmarks(
    user_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """List bookmarks for a user (or empty if no user)."""
    if not user_id:
        return BookmarkOut(bookmarks=[])
    stmt = select(Bookmark).where(Bookmark.user_id == user_id).order_by(Bookmark.created_at.desc())
    result = await db.execute(stmt)
    bookmarks = result.scalars().all()
    return BookmarkOut(bookmarks=[
        BookmarkItem(
            id=b.id,
            session_id=b.session_id,
            message_id=b.message_id,
            content=b.content,
            note=b.note,
            created_at=b.created_at.isoformat() if b.created_at else "",
        ) for b in bookmarks
    ])


@router.delete("/bookmarks/{bookmark_id}")
async def delete_bookmark(bookmark_id: int, db: AsyncSession = Depends(get_db)):
    """Remove a bookmark."""
    stmt = select(Bookmark).where(Bookmark.id == bookmark_id)
    result = await db.execute(stmt)
    bm = result.scalar_one_or_none()
    if not bm:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    await db.delete(bm)
    await db.commit()
    return {"ok": True}
