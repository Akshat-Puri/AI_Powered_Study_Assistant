# ──────────────────────────────────────────────
# Services Package — All building-block & feature services
# ──────────────────────────────────────────────

# Building-block services (used by engines)
from app.src.services.llm_service import (
    SUPPORTED_PROVIDERS, DEFAULT_MODELS, PROVIDERS_MAP,
    create_llm, create_json_llm, build_chain, build_lc_history,
)
from app.src.services.search_service import web_search, SearchResponse
from app.src.services.youtube_service import find_top_videos, YouTubeVideo
from app.src.services.json_repair import repair_json
from app.src.services.file_processing import process_uploaded_files

# Feature services
from app.src.services.flashcard_service import generate_flashcards
from app.src.services.summary_service import summarize_session
from app.src.services.quiz_service import generate_quiz
from app.src.services.mindmap_service import extract_mind_map
from app.src.services.auth_service import hash_password, generate_token, validate_token
