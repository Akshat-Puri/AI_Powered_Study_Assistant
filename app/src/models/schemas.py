# ──────────────────────────────────────────────
# AI Study Assistant – Pydantic Schemas
# ──────────────────────────────────────────────
from __future__ import annotations
from typing import List, Optional
from pydantic import BaseModel


class MessageIn(BaseModel):
    """Incoming user message."""
    content: str
    session_id: Optional[str] = None  # None → create new session
    model_provider: Optional[str] = None   # "openai" | "gemini" | "claude"
    api_key: Optional[str] = None          # user-supplied, never persisted
    user_id: Optional[str] = None          # logged-in user id
    guest_mode: bool = False               # True → don’t persist messages

class EditMessageIn(MessageIn):
    """Edit a previous message and regenerate the AI response."""
    message_index: int  # 0-based index of the message to edit (user msg)

class BlogLink(BaseModel):
    title: str
    url: str


class VideoInfo(BaseModel):
    video_id: str
    title: str
    channel: str
    duration: str
    views: str
    thumbnail: str
    url: str


class MessageOut(BaseModel):
    """Response payload returned to the frontend."""
    session_id: str
    role: str = "assistant"
    content: str
    source: str = "ddgs"  # "openai" | "gemini" | "claude" | "ddgs"
    blog_links: List[BlogLink] = []
    video: Optional[VideoInfo] = None
    videos: List[VideoInfo] = []  # all videos (top + recommended)
    quota_exceeded: bool = False   # True when API quota/credits exhausted


class SessionSummary(BaseModel):
    id: str
    title: str
    created_at: str
    updated_at: str


class SessionDetail(BaseModel):
    id: str
    title: str
    messages: List[dict]


# ── Flashcard schemas ────────────────────────
class FlashcardIn(BaseModel):
    """Request to generate flashcards from response text."""
    response_text: str
    session_id: str
    model_provider: Optional[str] = None
    api_key: Optional[str] = None


class FlashcardItem(BaseModel):
    id: Optional[int] = None
    question: str
    answer: str
    box: int = 1          # Leitner box 1–5
    next_review: Optional[str] = None


class FlashcardOut(BaseModel):
    cards: List[FlashcardItem]


class FlashcardReviewIn(BaseModel):
    """Update a flashcard's Leitner box after review."""
    card_id: int
    correct: bool


# ── Summary schemas ──────────────────────────
class SummaryIn(BaseModel):
    session_id: str
    model_provider: Optional[str] = None
    api_key: Optional[str] = None


class SummaryOut(BaseModel):
    summary: str


# ── Quiz schemas ─────────────────────────────
class QuizIn(BaseModel):
    session_id: str
    num_questions: int = 5
    model_provider: Optional[str] = None
    api_key: Optional[str] = None


class QuizQuestion(BaseModel):
    type: str  # "multiple_choice" | "fill_in_blank"
    question: str
    options: List[str] = []
    correct_answer: str
    explanation: str = ""


class QuizOut(BaseModel):
    topic: str = ""
    questions: List[QuizQuestion] = []
    error: Optional[str] = None


class QuizSubmitIn(BaseModel):
    """Submit answers for scoring."""
    answers: List[dict]  # [{question_index: int, user_answer: str}]
    quiz: dict           # The original quiz object


# ── Mind Map schemas ─────────────────────────
class MindMapIn(BaseModel):
    session_id: str
    model_provider: Optional[str] = None
    api_key: Optional[str] = None


class MindMapNode(BaseModel):
    id: str
    label: str
    group: str = ""


class MindMapEdge(BaseModel):
    source: str  # mapped from "from" in backend
    target: str  # mapped from "to" in backend
    label: str = ""


class MindMapOut(BaseModel):
    central_topic: str = ""
    nodes: List[MindMapNode] = []
    edges: List[MindMapEdge] = []
    error: Optional[str] = None


# ── Bookmark schemas ─────────────────────────
class BookmarkIn(BaseModel):
    session_id: str
    message_id: int
    content: str
    note: Optional[str] = None
    user_id: Optional[str] = None


class BookmarkItem(BaseModel):
    id: int
    session_id: str
    message_id: int
    content: str
    note: Optional[str] = None
    created_at: str


class BookmarkOut(BaseModel):
    bookmarks: List[BookmarkItem]


# ── Auth schemas ─────────────────────────────
class RegisterIn(BaseModel):
    email: str
    password: str
    display_name: Optional[str] = None


class LoginIn(BaseModel):
    email: str
    password: str


class AuthOut(BaseModel):
    token: str
    user_id: str
    email: str
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    auth_provider: str = "email"


class UserProfile(BaseModel):
    user_id: str
    email: str
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    auth_provider: str = "email"
