# ──────────────────────────────────────────────
# Chat Routes — /chat, /chat/stream, /chat/edit, /chat-with-files
# ──────────────────────────────────────────────
from __future__ import annotations

import json
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.src.models.database import get_db
from app.src.models.models import ChatSession, ChatMessage, generate_uuid
from app.src.models.schemas import MessageIn, MessageOut, EditMessageIn
from app.src.engine.ai_engine import get_ai_response, stream_ai_response, get_file_analysis_response
from app.src.services.file_processing import process_uploaded_files
from app.routes.helpers import resolve_or_create_session

logger = logging.getLogger(__name__)
router = APIRouter()


# ── Chat endpoint ─────────────────────────────
@router.post("/chat", response_model=MessageOut)
async def chat(payload: MessageIn, db: AsyncSession = Depends(get_db)):
    """
    Accept a user message, run AI pipeline, persist messages, return response.
    If guest_mode is True, skip all DB persistence.
    """
    title = payload.content[:60].strip()
    if len(payload.content) > 60:
        title += "…"

    session_id, existing_messages = await resolve_or_create_session(
        db=db,
        session_id=payload.session_id,
        user_id=payload.user_id,
        guest_mode=payload.guest_mode,
        title=title,
    )

    # Persist user message (skip for guest)
    if not payload.guest_mode:
        user_msg = ChatMessage(session_id=session_id, role="user", content=payload.content)
        db.add(user_msg)

    # Build conversation history for the LLM
    history = existing_messages.copy()
    history.append({"role": "user", "content": payload.content})

    # Get AI response (search + YouTube + LLM)
    ai_resp = await get_ai_response(
        payload.content,
        history,
        provider=payload.model_provider,
        api_key=payload.api_key,
    )

    # Persist assistant message (with extra metadata) — skip for guest
    meta = {}
    if ai_resp.blog_links:
        meta["blog_links"] = ai_resp.blog_links
    if ai_resp.video:
        meta["video"] = ai_resp.video
    if ai_resp.videos:
        meta["videos"] = ai_resp.videos
    meta["source"] = ai_resp.source

    if not payload.guest_mode:
        assistant_msg = ChatMessage(
            session_id=session_id,
            role="assistant",
            content=ai_resp.answer,
            metadata_json=json.dumps(meta) if meta else None,
        )
        db.add(assistant_msg)
        await db.commit()

    return MessageOut(
        session_id=session_id,
        content=ai_resp.answer,
        source=ai_resp.source,
        blog_links=ai_resp.blog_links,
        video=ai_resp.video,
        videos=ai_resp.videos,
    )


# ── Chat with file uploads ───────────────────
@router.post("/chat-with-files", response_model=MessageOut)
async def chat_with_files(
    content: str = Form("Analyze these files."),
    session_id: Optional[str] = Form(None),
    model_provider: Optional[str] = Form(None),
    api_key: Optional[str] = Form(None),
    user_id: Optional[str] = Form(None),
    guest_mode: bool = Form(False),
    files: List[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
):
    """
    Accept file uploads + user prompt, analyse via LLM (vision / text).
    No search-engine fallback — if quota exceeded, returns a clear error.
    """
    file_names = ", ".join(f.filename or "file" for f in files[:3])
    title = f"📎 {file_names}"[:60]
    if len(file_names) > 55:
        title += "…"

    session_id, existing_messages = await resolve_or_create_session(
        db=db,
        session_id=session_id,
        user_id=user_id,
        guest_mode=guest_mode,
        title=title,
    )

    # Persist user message (skip for guest)
    file_label = ", ".join(f.filename or "file" for f in files)
    user_text = f"[Files: {file_label}]\n{content}"
    if not guest_mode:
        user_msg = ChatMessage(session_id=session_id, role="user", content=user_text)
        db.add(user_msg)

    # Process uploaded files into content parts for the LLM
    file_contents = await process_uploaded_files(files)

    # Build conversation history
    history = existing_messages.copy()
    history.append({"role": "user", "content": user_text})

    # Call AI (no fallback)
    ai_resp = await get_file_analysis_response(
        user_input=content,
        file_contents=file_contents,
        history=history,
        provider=model_provider,
        api_key=api_key,
    )

    # Persist assistant message (skip for guest)
    meta = {"source": ai_resp.source, "file_analysis": True}
    if ai_resp.quota_exceeded:
        meta["quota_exceeded"] = True

    if not guest_mode:
        assistant_msg = ChatMessage(
            session_id=session_id,
            role="assistant",
            content=ai_resp.answer,
            metadata_json=json.dumps(meta),
        )
        db.add(assistant_msg)
        await db.commit()

    return MessageOut(
        session_id=session_id,
        content=ai_resp.answer,
        source=ai_resp.source,
        quota_exceeded=ai_resp.quota_exceeded,
    )


# ── Streaming Chat (SSE) ─────────────────────
@router.post("/chat/stream")
async def chat_stream(payload: MessageIn, db: AsyncSession = Depends(get_db)):
    """
    SSE endpoint: streams tokens as `data: {json}\n\n` lines.
    The first event is "meta" (blog_links, videos, source),
    then "token" events, then a final "done" event.
    """
    title = payload.content[:60].strip()
    if len(payload.content) > 60:
        title += "…"

    session_id, existing_messages = await resolve_or_create_session(
        db=db,
        session_id=payload.session_id,
        user_id=payload.user_id,
        guest_mode=payload.guest_mode,
        title=title,
    )

    # Persist user message (skip for guest)
    if not payload.guest_mode:
        user_msg = ChatMessage(session_id=session_id, role="user", content=payload.content)
        db.add(user_msg)
        await db.commit()

    history = existing_messages.copy()
    history.append({"role": "user", "content": payload.content})

    async def event_generator():
        # Yield session_id first so the frontend knows it
        yield f"data: {json.dumps({'event': 'session', 'data': {'session_id': session_id}})}\n\n"

        full_text = ""
        source = "ddgs"

        async for chunk in stream_ai_response(
            payload.content, history,
            provider=payload.model_provider,
            api_key=payload.api_key,
        ):
            evt = chunk["event"]
            if evt == "meta":
                source = chunk["data"].get("source", "ddgs")
                yield f"data: {json.dumps(chunk)}\n\n"
            elif evt == "token":
                yield f"data: {json.dumps(chunk)}\n\n"
            elif evt == "done":
                full_text = chunk["data"]["full_text"]
                yield f"data: {json.dumps(chunk)}\n\n"
            elif evt == "error":
                yield f"data: {json.dumps(chunk)}\n\n"

        # Persist assistant message after streaming is done (skip for guest)
        if full_text and not payload.guest_mode:
            meta = {"source": source}
            assistant_msg = ChatMessage(
                session_id=session_id,
                role="assistant",
                content=full_text,
                metadata_json=json.dumps(meta),
            )
            async with db.begin():
                db.add(assistant_msg)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ── Edit & Regenerate ────────────────────────
@router.post("/chat/edit", response_model=MessageOut)
async def edit_and_regenerate(
    payload: EditMessageIn,
    db: AsyncSession = Depends(get_db),
):
    """
    Edit a previous user message and regenerate the AI response.
    Deletes all messages at and after the edited index, then re-sends.
    """
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    from fastapi import HTTPException

    if not payload.session_id:
        raise HTTPException(status_code=400, detail="session_id required")

    stmt = (
        select(ChatSession)
        .options(selectinload(ChatSession.messages))
        .where(ChatSession.id == payload.session_id)
    )
    result = await db.execute(stmt)
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Delete messages at and after the edited index
    sorted_msgs = sorted(session.messages, key=lambda m: m.created_at)
    if payload.message_index < 0 or payload.message_index >= len(sorted_msgs):
        raise HTTPException(status_code=400, detail="Invalid message index")

    msgs_to_delete = sorted_msgs[payload.message_index:]
    for msg in msgs_to_delete:
        await db.delete(msg)
    await db.flush()

    # Reload remaining messages
    remaining = sorted_msgs[:payload.message_index]
    existing_messages = [{"role": m.role, "content": m.content} for m in remaining]

    # Persist new user message
    user_msg = ChatMessage(session_id=payload.session_id, role="user", content=payload.content)
    db.add(user_msg)

    # Build history
    history = existing_messages.copy()
    history.append({"role": "user", "content": payload.content})

    # Get AI response
    ai_resp = await get_ai_response(
        payload.content,
        history,
        provider=payload.model_provider,
        api_key=payload.api_key,
    )

    # Persist assistant message
    meta = {}
    if ai_resp.blog_links:
        meta["blog_links"] = ai_resp.blog_links
    if ai_resp.video:
        meta["video"] = ai_resp.video
    if ai_resp.videos:
        meta["videos"] = ai_resp.videos
    meta["source"] = ai_resp.source

    assistant_msg = ChatMessage(
        session_id=payload.session_id,
        role="assistant",
        content=ai_resp.answer,
        metadata_json=json.dumps(meta) if meta else None,
    )
    db.add(assistant_msg)
    await db.commit()

    return MessageOut(
        session_id=payload.session_id,
        content=ai_resp.answer,
        source=ai_resp.source,
        blog_links=ai_resp.blog_links,
        video=ai_resp.video,
        videos=ai_resp.videos,
    )
