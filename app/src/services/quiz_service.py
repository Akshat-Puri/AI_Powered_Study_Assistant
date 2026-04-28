# ──────────────────────────────────────────────
# Quiz Service — Generate educational quizzes
# ──────────────────────────────────────────────
from __future__ import annotations

import logging

from langchain_core.messages import SystemMessage, HumanMessage

from app.src.services.llm_service import create_json_llm, SUPPORTED_PROVIDERS
from app.src.services.json_repair import repair_json

logger = logging.getLogger(__name__)

QUIZ_PROMPT = """Based on the following conversation context, generate a quiz with {num_questions} questions \
about the topic being discussed. Mix multiple-choice questions (with 4 options, one correct) \
and fill-in-the-blank questions.

Conversation context:
{context}

Return ONLY a valid JSON object with this exact structure:
{{
  "topic": "Brief topic name",
  "questions": [
    {{
      "type": "multiple_choice",
      "question": "What is ...?",
      "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
      "correct_answer": "A) ...",
      "explanation": "Brief explanation of why this is correct"
    }},
    {{
      "type": "fill_in_blank",
      "question": "The process of ___ is used to ...",
      "correct_answer": "word or phrase",
      "explanation": "Brief explanation"
    }}
  ]
}}

Return the JSON object and nothing else — no markdown fences, no explanation."""


async def generate_quiz(
    messages: list[dict],
    num_questions: int = 5,
    provider: str | None = None,
    api_key: str | None = None,
) -> dict:
    """Generate a quiz from conversation context."""
    if not provider or not api_key or provider.lower() not in SUPPORTED_PROVIDERS:
        return {"error": "Please select an AI model and provide an API key to generate quizzes."}

    context_lines = []
    for msg in messages[-10:]:
        role = msg.get("role", "user").capitalize()
        content = msg.get("content", "")[:500]
        context_lines.append(f"{role}: {content}")
    context = "\n".join(context_lines)

    try:
        llm = create_json_llm(provider, api_key)
        result = await llm.ainvoke([
            SystemMessage(content="You are a quiz generator for educational purposes. You MUST return valid JSON only — no markdown, no explanation, no trailing text."),
            HumanMessage(content=QUIZ_PROMPT.format(context=context, num_questions=num_questions)),
        ])
        raw = result.content.strip()
        return repair_json(raw)
    except Exception as exc:
        logger.error("Quiz generation failed: %s", exc)
        return {"error": f"Quiz generation failed: {str(exc)[:200]}"}
