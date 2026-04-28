# ──────────────────────────────────────────────
# Engine Package — Two-engine architecture
#   1. ai_engine      → Primary LLM-powered engine
#   2. fallback_engine → DDGS-based fallback engine
# Both engines consume services from app.src.services
# ──────────────────────────────────────────────
from app.src.engine.ai_engine import (
    AssistantResponse,
    FileAnalysisResponse,
    get_ai_response,
    stream_ai_response,
    get_file_analysis_response,
)
from app.src.engine.fallback_engine import (
    FallbackResponse,
    get_fallback_response,
    build_fallback_answer,
)
