# ──────────────────────────────────────────────
# Routes Package — Aggregates all sub-routers
# ──────────────────────────────────────────────
from fastapi import APIRouter

from app.routes.auth import router as auth_router
from app.routes.chat import router as chat_router
from app.routes.sessions import router as sessions_router
from app.routes.summary import router as summary_router
from app.routes.flashcards import router as flashcards_router
from app.routes.quiz import router as quiz_router
from app.routes.mindmap import router as mindmap_router
from app.routes.bookmarks import router as bookmarks_router

router = APIRouter(prefix="/api")

# Order matters: specific paths before parametric ones
router.include_router(auth_router, tags=["auth"])
router.include_router(chat_router, tags=["chat"])
router.include_router(summary_router, tags=["summary"])       # /sessions/summarize before /sessions/{id}
router.include_router(sessions_router, tags=["sessions"])
router.include_router(flashcards_router, tags=["flashcards"])
router.include_router(quiz_router, tags=["quiz"])
router.include_router(mindmap_router, tags=["mindmap"])
router.include_router(bookmarks_router, tags=["bookmarks"])
