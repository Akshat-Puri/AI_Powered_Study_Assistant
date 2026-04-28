# ──────────────────────────────────────────────
# AI Study Assistant – FastAPI Application Entry
# ──────────────────────────────────────────────
import logging
import os

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from contextlib import asynccontextmanager

from app.config import get_settings
from app.src.models.database import init_db
from app.routes import router as api_router

settings = get_settings()

# ── LangSmith Tracing Setup ──────────────────
# Set env vars BEFORE any LangChain code runs so tracing is auto-detected
if settings.LANGSMITH_API_KEY and settings.LANGSMITH_TRACING.lower() == "true":
    os.environ["LANGSMITH_TRACING"] = "true"
    os.environ["LANGSMITH_API_KEY"] = settings.LANGSMITH_API_KEY
    os.environ["LANGSMITH_PROJECT"] = settings.LANGSMITH_PROJECT

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database tables on startup."""
    logger.info("🚀 Starting AI Study Assistant…")
    if os.environ.get("LANGSMITH_TRACING") == "true":
        logger.info("📊 LangSmith tracing ENABLED → project: %s", settings.LANGSMITH_PROJECT)
    else:
        logger.info("📊 LangSmith tracing disabled (set LANGSMITH_API_KEY in .env to enable)")
    await init_db()
    yield
    logger.info("👋 Shutting down…")


app = FastAPI(
    title="AI Study Assistant",
    version="1.0.0",
    lifespan=lifespan,
)

# Mount static files and templates
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# Register API routes
app.include_router(api_router)


@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    """Serve the main chat interface."""
    return templates.TemplateResponse("index.html", {"request": request})
