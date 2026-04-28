# 🎓 AI-Powered Study Assistant

An interactive, web-based study assistant that combines conversational AI (LangChain + **OpenAI / Gemini / Claude**), live web search, and YouTube video embedding to create an immersive learning experience — all wrapped in a clean ChatGPT-style interface.

Users choose their preferred LLM and supply their own API key at runtime — **no keys are stored on the server**. If a key is invalid or runs out of credits, the system automatically falls back to DuckDuckGo Search (DDGS) so answers are always available.

---

## 📸 Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     BROWSER (Frontend)                      │
│  ┌──────────┐  ┌────────────────────────────────────────┐   │
│  │ Sidebar  │  │  [🔄 Model Logo Bar – click to switch] │   │
│  │ ───────  │  │  ┌──────────────────────────────────┐  │   │
│  │ New Chat │  │  │  AI Response (Markdown)          │  │   │
│  │ (Model   │  │  │  📖 Blog Links                   │  │   │
│  │  Picker) │  │  │  ▶️  YouTube Video Player        │  │   │
│  │ History  │  │  │  🏷️  Source Banner (per message) │  │   │
│  │ Session  │  │  └──────────────────────────────────┘  │   │
│  │ List     │  │  ┌──────────────────────────────────┐  │   │
│  └──────────┘  │  │  🎤 Input Area (text + voice)    │  │   │
│                │  └──────────────────────────────────┘  │   │
│  ┌───────────────────────────────────────────────────┐  │   │
│  │ Model Selection Modal  │  API Key Input Modal     │  │   │
│  │ OpenAI · Gemini · Claude │  (user-supplied, ephemeral) │   │
│  └───────────────────────────────────────────────────┘  │   │
│                └────────────────────────────────────────┘   │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP (JSON) + provider + api_key
                           ▼
┌──────────────────────────────────────────────────────────────┐
│                  FastAPI Backend (Python)                    │
│  ┌──────────────────────────────────────────────────────────┐│
│  │  app/routes/          (Modular API Route Handlers)       ││
│  │  ├── chat.py          Chat, streaming, file uploads      ││
│  │  ├── sessions.py      Session CRUD                       ││
│  │  ├── flashcards.py    Flashcard generation & review      ││
│  │  ├── quiz.py          Quiz generation & scoring          ││
│  │  ├── mindmap.py       Concept mind map extraction        ││
│  │  ├── bookmarks.py     Bookmark management                ││
│  │  ├── summary.py       Session summarization              ││
│  │  └── auth.py          Authentication (register/login)    ││
│  └──────┬───────────────────────────────────────────────────┘│
│         │                                                    │
│  ┌──────▼──────────────────────────────────────────────────┐ │
│  │  app/src/engine/          (Two-Engine Architecture)     │ │
│  │  ├── ai_engine.py         Primary LLM-powered engine   │ │
│  │  └── fallback_engine.py   DDGS fallback engine          │ │
│  └──────┬──────────────────────────────────────────────────┘ │
│         │  (engines consume services ↓)                      │
│  ┌──────▼──────────────────────────────────────────────────┐ │
│  │  app/src/services/        (All Services)                │ │
│  │  ├── llm_service.py       LLM creation & config         │ │
│  │  ├── search_service.py    DuckDuckGo web search         │ │
│  │  ├── youtube_service.py   YouTube via DuckDuckGo        │ │
│  │  ├── json_repair.py       Robust LLM JSON parsing      │ │
│  │  ├── file_processing.py   Upload file handling (PDF…)   │ │
│  │  ├── flashcard_service.py Flashcard extraction           │ │
│  │  ├── quiz_service.py      Quiz generation               │ │
│  │  ├── mindmap_service.py   Concept graph extraction      │ │
│  │  ├── summary_service.py   Session summarization         │ │
│  │  └── auth_service.py      Token & password management   │ │
│  └──────┬──────────────────────────────────────────────────┘ │
│         │                                                    │
│  ┌──────▼──────────────────────────────────────────────────┐ │
│  │  app/src/models/          (Data Layer)                  │ │
│  │  ├── models.py            ORM (User, ChatSession, etc.) │ │
│  │  ├── schemas.py           Pydantic request/response     │ │
│  │  └── database.py          Async SQLAlchemy + SQLite     │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

---

## ✨ Features

| Feature | Description |
|---|---|
| **Multi-LLM Support** | Choose from **OpenAI GPT**, **Google Gemini**, or **Anthropic Claude** per session |
| **Runtime API Keys** | Users supply their own API key — never stored on the server |
| **DDGS Fallback** | Automatic DuckDuckGo Search fallback when the LLM is unavailable |
| **Streaming Responses** | Real-time token-by-token streaming via Server-Sent Events (SSE) |
| **Model Switching** | Click the active model logo to switch LLMs mid-conversation |
| **Source Banners** | Every response shows which model/source generated the answer |
| **Web Search** | DuckDuckGo search runs transparently in the background |
| **Blog Recommendations** | 2–3 authoritative blog/article links per response |
| **YouTube Video** | Most-viewed relevant video embedded with custom controls |
| **File Upload & Analysis** | Upload images, code, PDFs — analyzed via vision/text LLMs |
| **Flashcard Generator** | AI-generated flashcards with Leitner spaced-repetition system |
| **Quiz Mode** | Auto-generated quizzes (multiple choice + fill-in-blank) from conversations |
| **Concept Mind Map** | D3.js-powered interactive concept graph extracted from chat |
| **Session Summarization** | AI-generated study notes from any conversation |
| **Message Edit & Regenerate** | Edit previous messages and regenerate AI responses |
| **Bookmarks** | Save individual responses or entire chats for later review |
| **Multi-User Auth** | Email/password registration with user-scoped history |
| **Guest Mode** | Chat without an account (no persistence) |
| **Light/Dark Theme** | Toggle between light and dark themes |
| **Chat History** | Sidebar with clickable sessions, search, new chat, delete |
| **Voice Input** | Web Speech API – click the mic to dictate questions |
| **Markdown Rendering** | Code highlighting, tables, lists, blockquotes |
| **Keyboard Shortcuts** | Quick actions for common operations |
| **Notes Export** | Export summaries and study notes |
| **Responsive Design** | Works on desktop, tablet, and mobile |
| **LangSmith Tracing** | Optional LangSmith integration for LLM observability |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Python 3.11+, FastAPI, Uvicorn |
| **AI/LLM** | LangChain + OpenAI GPT-4o-mini, Google Gemini 2.5 Flash, Anthropic Claude Sonnet 4 |
| **Database** | SQLAlchemy (async) + SQLite |
| **Web Search** | DuckDuckGo Search via `ddgs` (no API key needed) |
| **YouTube** | DuckDuckGo site-restricted search (no API key needed) |
| **Frontend** | Vanilla JS, CSS3, Jinja2 templates |
| **Markdown** | Marked.js + Highlight.js |
| **Voice** | Web Speech API (browser-native) |

---

## 📁 Project Structure

```
AI_Powered_Study_Assistant/
├── app/
│   ├── __init__.py
│   ├── config.py                  # Pydantic settings from .env
│   ├── main.py                    # FastAPI app entry point + LangSmith setup
│   ├── routes/                    # Modular API route handlers
│   │   ├── __init__.py            # Aggregates all sub-routers
│   │   ├── auth.py                # /auth/* (register, login, OAuth, logout)
│   │   ├── bookmarks.py           # /bookmarks/* (add, list, delete, chat)
│   │   ├── chat.py                # /chat, /chat/stream, /chat/edit, /chat-with-files
│   │   ├── flashcards.py          # /flashcards/* (generate, review, Leitner)
│   │   ├── helpers.py             # Shared route utilities (session resolution)
│   │   ├── mindmap.py             # /mindmap/generate
│   │   ├── quiz.py                # /quiz/generate, /quiz/score
│   │   ├── sessions.py            # /sessions CRUD
│   │   └── summary.py             # /sessions/summarize
│   └── src/
│       ├── __init__.py
│       ├── engine/                # Two-engine orchestration layer
│       │   ├── __init__.py        # Re-exports engine symbols
│       │   ├── ai_engine.py       # Primary LLM-powered AI engine
│       │   └── fallback_engine.py # DDGS fallback engine (no LLM needed)
│       ├── models/                # Database & data layer
│       │   ├── __init__.py        # Re-exports key model symbols
│       │   ├── models.py          # User, ChatSession, ChatMessage, Flashcard, Bookmark ORM
│       │   ├── schemas.py         # Pydantic request/response models
│       │   └── database.py        # Async SQLAlchemy engine & session
│       └── services/              # All building-block & feature services
│           ├── __init__.py        # Re-exports key service symbols
│           ├── llm_service.py     # LLM provider creation & configuration
│           ├── search_service.py  # DuckDuckGo web search
│           ├── youtube_service.py # YouTube search via DuckDuckGo
│           ├── json_repair.py     # Robust JSON extraction & repair
│           ├── file_processing.py # Upload file handling (PDF, images, text)
│           ├── flashcard_service.py   # AI flashcard generation
│           ├── quiz_service.py    # AI quiz generation
│           ├── mindmap_service.py # Concept graph extraction
│           ├── summary_service.py # Session summarization
│           └── auth_service.py    # Token management & password hashing
├── static/
│   ├── css/
│   │   └── style.css              # Full theme stylesheet (light + dark)
│   └── js/
│       └── app.js                 # Frontend application logic
├── templates/
│   └── index.html                 # Main chat interface
├── .env                           # Environment variables (API keys, settings)
├── requirements.txt               # Python dependencies
├── run.py                         # Server launcher
└── README.md                      # This file
```

---

## 🚀 Quick Start

### 1. Clone & Navigate

```bash
cd AI_Powered_Study_Assistant
```

### 2. Create Virtual Environment

```bash
python -m venv venv

# Windows
venv\Scripts\activate

# macOS / Linux
source venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure Environment (Optional)

The application **does not require a `.env` file** — API keys are provided by the user at runtime through the browser UI.

If you want to set optional server-level defaults:

```bash
copy .env.example .env
```

```env
# Optional — users supply their own keys via the UI
TEMPERATURE=0.7
MAX_TOKENS=1024
HOST=127.0.0.1
PORT=8000
DEBUG=true
```

### 5. Run the Server

```bash
python run.py
```

Open **http://127.0.0.1:8000** in your browser.

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Serve the chat UI |
| `POST` | `/api/chat` | Send a message, get AI response |
| `POST` | `/api/chat/stream` | SSE streaming chat endpoint |
| `POST` | `/api/chat/edit` | Edit a message and regenerate |
| `POST` | `/api/chat-with-files` | Upload files for AI analysis |
| `GET` | `/api/sessions` | List all chat sessions |
| `GET` | `/api/sessions/{id}` | Get session with messages |
| `DELETE` | `/api/sessions/{id}` | Delete a chat session |
| `POST` | `/api/sessions/summarize` | Summarize a session into study notes |
| `POST` | `/api/flashcards/generate` | Generate flashcards from response text |
| `GET` | `/api/flashcards/{session_id}` | Get flashcards for a session |
| `POST` | `/api/flashcards/review` | Update flashcard Leitner box |
| `POST` | `/api/quiz/generate` | Generate a quiz from session context |
| `POST` | `/api/quiz/score` | Score a quiz submission |
| `POST` | `/api/mindmap/generate` | Extract concept mind map |
| `POST` | `/api/bookmarks` | Bookmark an AI response |
| `POST` | `/api/bookmarks/chat` | Bookmark an entire chat session |
| `GET` | `/api/bookmarks` | List user bookmarks |
| `DELETE` | `/api/bookmarks/{id}` | Delete a bookmark |
| `POST` | `/api/auth/register` | Register with email + password |
| `POST` | `/api/auth/login` | Login with email + password |
| `POST` | `/api/auth/oauth` | OAuth callback (Google/GitHub) |
| `GET` | `/api/auth/me` | Get current user profile |
| `POST` | `/api/auth/logout` | Invalidate session token |

### POST `/api/chat` – Request

```json
{
  "content": "Explain how RAG works",
  "session_id": null,
  "model_provider": "openai",
  "api_key": "sk-…"
}
```

| Field | Type | Description |
|---|---|---|
| `content` | string | The user's question |
| `session_id` | string or null | Existing session ID, or `null` to create a new one |
| `model_provider` | string or null | `"openai"`, `"gemini"`, or `"claude"` (null → DDGS only) |
| `api_key` | string or null | User-supplied API key for the chosen provider |

### POST `/api/chat` – Response

```json
{
  "session_id": "uuid-here",
  "role": "assistant",
  "content": "# Retrieval-Augmented Generation\n\nRAG combines...",
  "source": "openai",
  "blog_links": [
    { "title": "RAG Explained", "url": "https://..." }
  ],
  "video": {
    "video_id": "abc123",
    "title": "RAG Tutorial",
    "channel": "Tech Channel",
    "duration": "12:34",
    "views": "1.2M views",
    "thumbnail": "https://...",
    "url": "https://youtube.com/watch?v=abc123"
  }
}
```

The `source` field indicates which engine generated the answer:

| Value | Meaning |
|---|---|
| `"openai"` | Response from OpenAI GPT |
| `"gemini"` | Response from Google Gemini |
| `"claude"` | Response from Anthropic Claude |
| `"ddgs"` | Fallback — DuckDuckGo Search results (LLM unavailable) |
```

---

## 🎮 Usage Guide

### Starting a New Chat
1. Click **New Chat** in the sidebar
2. A **Model Selection** popup appears — choose OpenAI, Gemini, or Claude
3. Enter your **API key** for the selected provider (it is only held in browser memory — never sent to the server for storage)
4. Start chatting! Every response includes a small **source banner** showing which model answered

### Switching Models Mid-Conversation
- Click the **model logo** at the top of the chat area
- Select a different LLM from the popup
- Enter the new API key when prompted
- Subsequent messages use the new model; earlier messages keep their original source labels

### Chat Interface
- Type your question in the input area and press **Enter** (or click the send button)
- Click any **suggestion chip** on the welcome screen for quick topic starters
- Responses include: AI explanation → Source banner → Blog links → YouTube video
- If the API key is invalid or out of credits, the response falls back to **DDGS** (DuckDuckGo Search) automatically

### Voice Input
- Click the **🎤 microphone** button to start dictating
- Click again (or wait) to stop recording
- Your speech is transcribed into the input area

### Chat History (Sidebar)
- Each conversation is saved automatically
- **Click** any chat to resume it
- **New Chat** button starts a fresh conversation
- **Delete** a chat by clicking the ✕ icon or right-clicking → Delete
- **Search** through your history with the search bar

### YouTube Controls
- ▶️ **Play / Pause** toggle
- ⏪ **Rewind 10s** / ⏩ **Forward 10s**
- 🔊 **Volume slider**
- 🖼️ **Mini Player** (Picture-in-Picture or popup window)
- 📺 **Fullscreen** toggle

---

## ⚙️ Configuration

All settings are in `.env`:

| Variable | Default | Description |
|---|---|---|
| `TEMPERATURE` | `0.7` | Response creativity (0–1) |
| `MAX_TOKENS` | `1024` | Max response length |
| `HOST` | `127.0.0.1` | Server bind address |
| `PORT` | `8000` | Server port |
| `DEBUG` | `true` | Enable hot-reload & verbose logs |
| `DATABASE_URL` | `sqlite+aiosqlite:///./study_assistant.db` | Database connection string |
| `LANGSMITH_TRACING` | `false` | Enable LangSmith tracing (`true`/`false`) |
| `LANGSMITH_API_KEY` | — | LangSmith API key (optional) |
| `LANGSMITH_PROJECT` | `AI-Study-Assistant` | LangSmith project name |

> **Note:** LLM API keys are **not** configured in `.env`. Each user provides their own key through the browser UI when starting a chat session. This keeps the server stateless with respect to credentials.

---

## 🔧 How It Works

### Request Pipeline

1. **User sends a question** → `POST /api/chat` with `model_provider` + `api_key`
2. **Concurrently** (async):
   - 🔍 DuckDuckGo web search retrieves relevant results
   - 🎬 YouTube search finds the most-viewed related video
3. **LangChain** augments the user's question with search context
4. A **dynamic LLM** is created on the fly for the chosen provider using the user's API key
5. If the LLM call **fails** (bad key, no credits, network error), the system **falls back to DDGS** and returns search-result-based content
6. **Response** is assembled with answer + `source` label + blog links + video info
7. **Frontend** renders Markdown, source banner, blog links, and embedded video player

### Multi-LLM Architecture

```python
# app/src/services/llm_service.py  (simplified)
def create_llm(provider: str, api_key: str):
    if provider == "openai":
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(model="gpt-4o-mini", openai_api_key=api_key)
    elif provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(model="gemini-2.5-flash", google_api_key=api_key)
    elif provider == "claude":
        from langchain_anthropic import ChatAnthropic
        return ChatAnthropic(model="claude-sonnet-4-20250514", anthropic_api_key=api_key)

# LLM is created per-request — no keys stored server-side
chain = prompt_template | create_llm(provider, api_key)
result = await chain.ainvoke({"user_input": query, "history": messages})
```

---

## 🏗️ Modular Architecture (SOLID)

The codebase follows the **Single Responsibility Principle**, with backend logic split into two layers:

### Engine Layer (`app/src/engine/`)

Two-engine orchestration — engines consume services and coordinate the request pipeline.

| Module | Responsibility |
|---|---|
| `ai_engine.py` | **Primary engine** — orchestrates LLM + search + YouTube services for AI-powered chat, streaming, and file analysis. Falls back to `fallback_engine` on errors. |
| `fallback_engine.py` | **Fallback engine** — uses search & YouTube services to build answers when LLM is unavailable (no key, bad key, quota exceeded). |

### Service Layer (`app/src/services/`)

All building-block and feature services. Both engines and feature routes import from here.

| Module | Responsibility |
|---|---|
| `llm_service.py` | Creates LangChain chat models for OpenAI/Gemini/Claude with runtime API keys |
| `search_service.py` | DuckDuckGo web search (no API key needed) |
| `youtube_service.py` | YouTube video discovery via DuckDuckGo |
| `json_repair.py` | 6-step JSON repair pipeline for malformed LLM output |
| `file_processing.py` | File upload handling: image encoding, text extraction, PDF parsing |
| `flashcard_service.py` | Generates study flashcards from AI responses |
| `quiz_service.py` | Creates educational quizzes from conversation context |
| `mindmap_service.py` | Extracts concept graphs for D3.js visualization |
| `summary_service.py` | Summarizes sessions into structured study notes |
| `auth_service.py` | Token management, password hashing, session validation |

### Route Layer (`app/routes/`)

| Module | Endpoints |
|---|---|
| `chat.py` | `/chat`, `/chat/stream`, `/chat/edit`, `/chat-with-files` |
| `sessions.py` | `/sessions` (list, get, delete) |
| `flashcards.py` | `/flashcards/generate`, `/flashcards/{id}`, `/flashcards/review` |
| `quiz.py` | `/quiz/generate`, `/quiz/score` |
| `mindmap.py` | `/mindmap/generate` |
| `bookmarks.py` | `/bookmarks` (add, list, delete, chat) |
| `summary.py` | `/sessions/summarize` |
| `auth.py` | `/auth/register`, `/auth/login`, `/auth/oauth`, `/auth/me`, `/auth/logout` |
| `helpers.py` | Shared utilities (session resolution, message loading) |

---

## 📦 Key Libraries

| Library | Purpose |
|---|---|
| `fastapi` | Async web framework |
| `langchain` + `langchain-openai` | OpenAI LLM orchestration |
| `langchain-google-genai` | Google Gemini integration |
| `langchain-anthropic` | Anthropic Claude integration |
| `sqlalchemy` + `aiosqlite` | Async database ORM |
| `ddgs` | Free web search & YouTube search (no API key) |
| `marked.js` | Client-side Markdown → HTML |
| `highlight.js` | Syntax highlighting for code |
| Web Speech API | Browser-native voice recognition |

---

## 🗺️ Future Enhancements

- [x] ~~Multiple LLM provider support (Anthropic, Gemini)~~ — **Done!**
- [x] ~~Streaming responses (Server-Sent Events)~~ — **Done!**
- [x] ~~User authentication & personal history~~ — **Done!**
- [x] ~~File upload & AI analysis (images, PDF, code)~~ — **Done!**
- [x] ~~Flashcard generation from conversations~~ — **Done!**
- [x] ~~Quiz mode based on studied topics~~ — **Done!**
- [x] ~~Concept mind map visualization (D3.js)~~ — **Done!**
- [x] ~~Session summarization into study notes~~ — **Done!**
- [x] ~~Message edit & regeneration~~ — **Done!**
- [x] ~~Bookmarked responses~~ — **Done!**
- [x] ~~Light/Dark theme toggle~~ — **Done!**
- [x] ~~SOLID refactoring into modular architecture~~ — **Done!**
- [x] ~~LangSmith tracing integration~~ — **Done!**
- [x] ~~Engine / Services layer separation~~ — **Done!**
- [ ] RAG with local document upload (vector store)
- [ ] Export chat as PDF/Markdown
- [ ] Per-provider model selector (e.g. GPT-4o vs GPT-4o-mini)
- [ ] Cost estimation per message
- [ ] JWT-based production authentication
- [ ] Real OAuth2 integration (Google/GitHub)

---

## 📄 License

MIT License — feel free to use, modify, and distribute.
