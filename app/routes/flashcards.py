# ──────────────────────────────────────────────
# Flashcard Routes — /flashcards/*
# ──────────────────────────────────────────────
from __future__ import annotations

import datetime
import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.src.models.database import get_db
from app.src.models.models import Flashcard
from app.src.models.schemas import FlashcardIn, FlashcardOut, FlashcardItem, FlashcardReviewIn
from app.src.services.flashcard_service import generate_flashcards

logger = logging.getLogger(__name__)
router = APIRouter()

# Leitner intervals (in days) per box
_LEITNER_INTERVALS = {1: 1, 2: 3, 3: 7, 4: 14, 5: 30}


@router.post("/flashcards/generate", response_model=FlashcardOut)
async def generate_flashcards_endpoint(
    payload: FlashcardIn,
    db: AsyncSession = Depends(get_db),
):
    """Generate flashcards from response text and persist them."""
    cards = await generate_flashcards(
        payload.response_text,
        provider=payload.model_provider,
        api_key=payload.api_key,
    )
    if not cards:
        return FlashcardOut(cards=[])

    result_cards = []
    for c in cards:
        fc = Flashcard(
            session_id=payload.session_id,
            question=c["question"],
            answer=c["answer"],
            box=1,
            next_review=datetime.datetime.utcnow(),
        )
        db.add(fc)
        await db.flush()
        result_cards.append(FlashcardItem(
            id=fc.id,
            question=fc.question,
            answer=fc.answer,
            box=fc.box,
            next_review=fc.next_review.isoformat() if fc.next_review else None,
        ))
    await db.commit()
    return FlashcardOut(cards=result_cards)


@router.get("/flashcards/{session_id}", response_model=FlashcardOut)
async def get_flashcards(session_id: str, db: AsyncSession = Depends(get_db)):
    """Get all flashcards for a session."""
    stmt = select(Flashcard).where(Flashcard.session_id == session_id).order_by(Flashcard.created_at)
    result = await db.execute(stmt)
    cards = result.scalars().all()
    return FlashcardOut(cards=[
        FlashcardItem(
            id=c.id, question=c.question, answer=c.answer,
            box=c.box, next_review=c.next_review.isoformat() if c.next_review else None,
        ) for c in cards
    ])


@router.post("/flashcards/review")
async def review_flashcard(
    payload: FlashcardReviewIn,
    db: AsyncSession = Depends(get_db),
):
    """Update a flashcard's Leitner box after review."""
    stmt = select(Flashcard).where(Flashcard.id == payload.card_id)
    result = await db.execute(stmt)
    card = result.scalar_one_or_none()
    if not card:
        raise HTTPException(status_code=404, detail="Flashcard not found")

    if payload.correct:
        card.box = min(card.box + 1, 5)
    else:
        card.box = 1

    interval = _LEITNER_INTERVALS.get(card.box, 1)
    card.next_review = datetime.datetime.utcnow() + datetime.timedelta(days=interval)
    await db.commit()
    return {"ok": True, "box": card.box, "next_review": card.next_review.isoformat()}
