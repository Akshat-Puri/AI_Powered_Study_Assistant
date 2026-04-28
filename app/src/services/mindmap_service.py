# ──────────────────────────────────────────────
# Mind Map Service — Concept extraction
# ──────────────────────────────────────────────
from __future__ import annotations

import logging

from langchain_core.messages import SystemMessage, HumanMessage

from app.src.services.llm_service import create_json_llm, SUPPORTED_PROVIDERS
from app.src.services.json_repair import repair_json

logger = logging.getLogger(__name__)

MINDMAP_PROMPT = """Analyze the following conversation and extract the key concepts and their relationships \
to create a mind map / concept graph.

Conversation:
{context}

Return ONLY a valid JSON object with this structure:
{{
  "central_topic": "Main topic name",
  "nodes": [
    {{"id": "node1", "label": "Concept Name", "group": "category"}},
    {{"id": "node2", "label": "Another Concept", "group": "category"}}
  ],
  "edges": [
    {{"from": "node1", "to": "node2", "label": "relationship"}}
  ]
}}

Extract 5-15 key concepts and their meaningful relationships. Use short labels.
Return the JSON object and nothing else — no markdown fences."""


async def extract_mind_map(
    messages: list[dict],
    provider: str | None = None,
    api_key: str | None = None,
) -> dict:
    """Extract concepts and relationships for a mind map."""
    if not provider or not api_key or provider.lower() not in SUPPORTED_PROVIDERS:
        return {"error": "Please select an AI model and provide an API key."}

    context_lines = []
    for msg in messages[-12:]:
        role = msg.get("role", "user").capitalize()
        content = msg.get("content", "")[:600]
        context_lines.append(f"{role}: {content}")
    context = "\n".join(context_lines)

    try:
        llm = create_json_llm(provider, api_key)
        result = await llm.ainvoke([
            SystemMessage(content="You are an expert at extracting key concepts and relationships from educational conversations. You MUST return valid JSON only — no markdown, no explanation."),
            HumanMessage(content=MINDMAP_PROMPT.format(context=context)),
        ])
        raw = result.content.strip()
        return repair_json(raw)
    except Exception as exc:
        logger.error("Mind map extraction failed: %s", exc)
        return {"error": f"Mind map extraction failed: {str(exc)[:200]}"}
