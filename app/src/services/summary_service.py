# ──────────────────────────────────────────────
# Summary Service — Conversation summarization
# ──────────────────────────────────────────────
from __future__ import annotations

import logging

from langchain_core.messages import SystemMessage, HumanMessage

from app.src.services.llm_service import create_llm, SUPPORTED_PROVIDERS

logger = logging.getLogger(__name__)

SUMMARY_PROMPT = """Summarize the following study conversation into concise, well-structured \
study notes. Use Markdown formatting with headings, bullet points, and key takeaways. \
Make the summary educational and easy to review.

Conversation:
{conversation}

Provide the summary as Markdown study notes."""


async def summarize_session(
    messages: list[dict],
    provider: str | None = None,
    api_key: str | None = None,
) -> str:
    """Summarize a conversation into study notes using the chosen LLM."""
    if not provider or not api_key or provider.lower() not in SUPPORTED_PROVIDERS:
        return "⚠️ Please select an AI model and provide an API key to generate summaries."

    conversation_lines = []
    for msg in messages:
        role = msg.get("role", "user").capitalize()
        content = msg.get("content", "")
        conversation_lines.append(f"**{role}:** {content}")
    conversation_text = "\n\n".join(conversation_lines)

    try:
        llm = create_llm(provider, api_key)
        result = await llm.ainvoke([
            SystemMessage(content="You are an expert study assistant that creates concise study notes."),
            HumanMessage(content=SUMMARY_PROMPT.format(conversation=conversation_text)),
        ])
        return result.content
    except Exception as exc:
        logger.error("Session summarization failed: %s", exc)
        return f"⚠️ Summarization failed: {str(exc)[:200]}"
