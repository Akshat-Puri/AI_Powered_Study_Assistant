# ──────────────────────────────────────────────
# Quiz Routes — /quiz/*
# ──────────────────────────────────────────────
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.src.models.database import get_db
from app.src.models.schemas import QuizIn, QuizSubmitIn
from app.src.services.quiz_service import generate_quiz
from app.routes.helpers import load_session_messages

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/quiz/generate")
async def generate_quiz_endpoint(
    payload: QuizIn,
    db: AsyncSession = Depends(get_db),
):
    """Generate a quiz from the current session context."""
    _session, messages = await load_session_messages(db, payload.session_id)
    quiz_data = await generate_quiz(
        messages,
        num_questions=payload.num_questions,
        provider=payload.model_provider,
        api_key=payload.api_key,
    )

    if "error" in quiz_data:
        return {"error": quiz_data["error"]}

    return quiz_data


@router.post("/quiz/score")
async def score_quiz(payload: QuizSubmitIn):
    """Score a quiz submission and return results."""
    questions = payload.quiz.get("questions", [])
    answers = payload.answers
    total = len(questions)
    correct_count = 0
    results = []

    for i, q in enumerate(questions):
        user_answer = ""
        for a in answers:
            if a.get("question_index") == i:
                user_answer = a.get("user_answer", "")
                break

        is_correct = user_answer.strip().lower() == q.get("correct_answer", "").strip().lower()
        if is_correct:
            correct_count += 1

        results.append({
            "question_index": i,
            "question": q.get("question", ""),
            "user_answer": user_answer,
            "correct_answer": q.get("correct_answer", ""),
            "is_correct": is_correct,
            "explanation": q.get("explanation", ""),
        })

    return {
        "total": total,
        "correct": correct_count,
        "score_percent": round((correct_count / total * 100) if total > 0 else 0),
        "results": results,
    }
