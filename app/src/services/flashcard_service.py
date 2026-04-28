# ──────────────────────────────────────────────
# Flashcard Service — Generate study flashcards
# ──────────────────────────────────────────────
from __future__ import annotations

import logging

from langchain_core.messages import SystemMessage, HumanMessage

from app.src.services.llm_service import create_json_llm, SUPPORTED_PROVIDERS
from app.src.services.json_repair import repair_json

logger = logging.getLogger(__name__)

FLASHCARD_PROMPT = """Based on the following AI assistant response, generate 3-5 flashcards \
that capture the key concepts. Each flashcard should have a clear question on the front \
and a concise answer on the back.

Response to extract flashcards from:
{response_text}

Return ONLY a valid JSON array of objects, each with "question" and "answer" keys. Example:
[{{"question": "What is X?", "answer": "X is..."}}, ...]

Return the JSON array and nothing else — no markdown fences, no explanation."""


async def generate_flashcards(
    response_text: str,
    provider: str | None = None,
    api_key: str | None = None,
) -> list[dict]:
    """
    Use the chosen LLM to extract flashcards from an assistant response.
    Returns a list of {"question": ..., "answer": ...} dicts.
    """
    if not provider or not api_key or provider.lower() not in SUPPORTED_PROVIDERS:
        return []

    try:
        llm = create_json_llm(provider, api_key)
        result = await llm.ainvoke([
            SystemMessage(content="You are a helpful study assistant that creates flashcards. You MUST return valid JSON only."),
            HumanMessage(content=FLASHCARD_PROMPT.format(response_text=response_text)),
        ])
        raw = result.content.strip()
        cards = repair_json(raw)
        if isinstance(cards, list):
            return [c for c in cards if "question" in c and "answer" in c]
    except Exception as exc:
        logger.error("Flashcard generation failed: %s", exc)
    return []
