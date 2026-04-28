# ──────────────────────────────────────────────
# LLM Service — Multi-provider model creation
# Supports: OpenAI, Gemini, Claude
# ──────────────────────────────────────────────
from __future__ import annotations

import logging
from typing import List

from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage

from app.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# ── Supported providers & defaults ────────────
SUPPORTED_PROVIDERS = {"openai", "gemini", "claude"}

DEFAULT_MODELS = {
    "openai": "gpt-4o-mini",
    "gemini": "gemini-2.5-flash",
    "claude": "claude-sonnet-4-20250514",
}

PROVIDERS_MAP = {"openai": "OpenAI", "gemini": "Gemini", "claude": "Claude"}

# ── System prompt ─────────────────────────────
SYSTEM_PROMPT = """You are an expert AI Study Assistant. Your purpose is to help \
students learn about technology topics including AI, machine learning, Python, \
LangChain, retrieval-augmented generation (RAG), APIs, web development, data \
science, and related subjects.

Guidelines:
- Provide concise, clear, and accurate explanations.
- Use examples and analogies when helpful.
- Structure longer answers with bullet points or numbered steps.
- When given search context, incorporate the most relevant facts naturally \
  without mentioning that a search was performed.
- Keep answers focused and educational.
- If the question is unclear, ask a clarifying question.
- Format your response using Markdown for readability.
"""

# ── Quota-detection helpers ───────────────────
_QUOTA_KEYWORDS = [
    "rate_limit", "rate limit", "quota", "insufficient_quota",
    "billing", "exceeded", "resource_exhausted", "tokens", "429", "limit",
]


class QuotaExceededError(Exception):
    """Raised when the LLM API returns a rate-limit / quota error."""


def is_quota_error(exc: Exception) -> bool:
    """Heuristic check whether an LLM exception is quota-related."""
    msg = str(exc).lower()
    return any(kw in msg for kw in _QUOTA_KEYWORDS)


# ── LLM creation ─────────────────────────────
def create_llm(provider: str, api_key: str):
    """
    Dynamically create a LangChain chat model for the given provider.
    The API key is supplied at runtime (never stored server-side).
    """
    provider = provider.lower()

    if provider == "openai":
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            model=DEFAULT_MODELS["openai"],
            temperature=settings.TEMPERATURE,
            max_tokens=settings.MAX_TOKENS,
            openai_api_key=api_key,
        )
    elif provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(
            model=DEFAULT_MODELS["gemini"],
            temperature=settings.TEMPERATURE,
            max_output_tokens=settings.MAX_TOKENS,
            google_api_key=api_key,
        )
    elif provider == "claude":
        from langchain_anthropic import ChatAnthropic
        return ChatAnthropic(
            model=DEFAULT_MODELS["claude"],
            temperature=settings.TEMPERATURE,
            max_tokens=settings.MAX_TOKENS,
            anthropic_api_key=api_key,
        )
    else:
        raise ValueError(f"Unsupported LLM provider: {provider}")


def create_json_llm(provider: str, api_key: str):
    """
    Create an LLM tuned for structured JSON output:
    lower temperature + higher token limit to avoid truncation.
    """
    provider = provider.lower()
    if provider == "openai":
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            model=DEFAULT_MODELS["openai"],
            temperature=0.3,
            max_tokens=2048,
            openai_api_key=api_key,
        )
    elif provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(
            model=DEFAULT_MODELS["gemini"],
            temperature=0.3,
            max_output_tokens=2048,
            google_api_key=api_key,
        )
    elif provider == "claude":
        from langchain_anthropic import ChatAnthropic
        return ChatAnthropic(
            model=DEFAULT_MODELS["claude"],
            temperature=0.3,
            max_tokens=2048,
            anthropic_api_key=api_key,
        )
    else:
        return create_llm(provider, api_key)


# ── Chain builder ─────────────────────────────
def build_chain(provider: str, api_key: str):
    """Build a prompt | llm chain on the fly."""
    llm = create_llm(provider, api_key)
    prompt_template = ChatPromptTemplate.from_messages([
        SystemMessage(content=SYSTEM_PROMPT),
        MessagesPlaceholder(variable_name="history"),
        ("human", "{user_input}"),
    ])
    return prompt_template | llm


# ── History conversion ────────────────────────
def build_lc_history(history: list[dict]) -> List:
    """Convert stored message dicts into LangChain message objects."""
    messages = []
    for msg in history:
        role = msg.get("role", "user")
        content = msg.get("content", "")
        if role == "user":
            messages.append(HumanMessage(content=content))
        elif role == "assistant":
            messages.append(AIMessage(content=content))
    return messages
