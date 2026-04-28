# ──────────────────────────────────────────────
# Mind Map Routes — /mindmap/*
# ──────────────────────────────────────────────
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.src.models.database import get_db
from app.src.models.schemas import MindMapIn
from app.src.services.mindmap_service import extract_mind_map
from app.routes.helpers import load_session_messages

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/mindmap/generate")
async def generate_mind_map_endpoint(
    payload: MindMapIn,
    db: AsyncSession = Depends(get_db),
):
    """Extract concepts and relationships for a mind map visualization."""
    _session, messages = await load_session_messages(db, payload.session_id)
    map_data = await extract_mind_map(
        messages,
        provider=payload.model_provider,
        api_key=payload.api_key,
    )

    if "error" in map_data:
        return {"error": map_data["error"]}

    # Normalize edge keys (backend returns "from"/"to", frontend needs "source"/"target")
    edges = []
    for e in map_data.get("edges", []):
        edges.append({
            "source": e.get("from", e.get("source", "")),
            "target": e.get("to", e.get("target", "")),
            "label": e.get("label", ""),
        })

    return {
        "central_topic": map_data.get("central_topic", ""),
        "nodes": map_data.get("nodes", []),
        "edges": edges,
    }
