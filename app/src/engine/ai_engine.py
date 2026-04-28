# ──────────────────────────────────────────────
# AI Engine — Primary LLM-powered engine
# Uses LLM, search & YouTube services for AI responses
# Falls back to fallback_engine when LLM is unavailable
# ──────────────────────────────────────────────
from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from typing import AsyncGenerator, List, Optional

from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import SystemMessage, HumanMessage

from app.src.services.llm_service import (
    create_llm, build_chain, build_lc_history,
    is_quota_error, SUPPORTED_PROVIDERS, SYSTEM_PROMPT, PROVIDERS_MAP,
)
from app.src.services.search_service import web_search, SearchResponse
from app.src.services.youtube_service import find_top_videos, YouTubeVideo

from app.src.engine.fallback_engine import (
    FallbackResponse, get_fallback_response, build_fallback_answer, _vid_dict,
)

logger = logging.getLogger(__name__)


# ── Response dataclasses ──────────────────────

@dataclass
class AssistantResponse:
    """Response from the primary AI engine."""
    answer: str
    source: str = "ddgs"
    blog_links: List[dict] = field(default_factory=list)
    video: Optional[dict] = None
    videos: List[dict] = field(default_factory=list)


@dataclass
class FileAnalysisResponse:
    """Response from a multimodal file analysis request."""
    answer: str
    source: str = "ddgs"
    quota_exceeded: bool = False


# ── Helpers ───────────────────────────────────

async def _search_and_youtube(user_input: str):
    """Fire web search + YouTube lookup concurrently."""
    search_task = asyncio.create_task(web_search(user_input))
    yt_task = asyncio.create_task(find_top_videos(user_input, max_videos=6))
    search_resp: SearchResponse = await search_task
    yt_videos: List[YouTubeVideo] = await yt_task
    return search_resp, yt_videos


def _augment_input(user_input: str, search_resp: SearchResponse) -> str:
    """Augment user input with web search context."""
    if not search_resp.results:
        return user_input
    snippets = [f"- {r.title}: {r.snippet}" for r in search_resp.results[:5]]
    search_context = "\n\nRelevant web information:\n" + "\n".join(snippets)
    return f"{user_input}\n\n[Context from web]{search_context}"


# ── Chat (non-streaming) ─────────────────────

async def get_ai_response(
    user_input: str,
    history: List[dict] | None = None,
    provider: str | None = None,
    api_key: str | None = None,
) -> AssistantResponse:
    """
    Orchestrate: web search + YouTube + LLM generation.
    Falls back to the fallback engine on any LLM error.
    """
    search_resp, yt_videos = await _search_and_youtube(user_input)
    augmented_input = _augment_input(user_input, search_resp)
    lc_history = build_lc_history(history or [])

    source = "ddgs"
    answer_text = None
    llm_error = None

    # ── Try the primary AI engine ──
    if provider and api_key and provider.lower() in SUPPORTED_PROVIDERS:
        try:
            logger.info("AI Engine: provider=%s, key_len=%d", provider, len(api_key))
            chain = build_chain(provider, api_key)
            result = await chain.ainvoke({
                "user_input": augmented_input,
                "history": lc_history,
            })
            answer_text = result.content
            source = provider.lower()
        except Exception as exc:
            llm_error = str(exc)
            logger.error("AI Engine LLM call failed for %s: %s", provider, exc)

    # ── Fall back to DDGS engine ──
    if answer_text is None:
        fallback = await get_fallback_response(
            user_input,
            error_detail=llm_error,
            search_resp=search_resp,
            yt_videos=yt_videos,
        )
        return AssistantResponse(
            answer=fallback.answer,
            source=fallback.source,
            blog_links=fallback.blog_links,
            video=fallback.video,
            videos=fallback.videos,
        )

    video_dict = _vid_dict(yt_videos[0]) if yt_videos else None
    videos_list = [_vid_dict(v) for v in yt_videos]

    return AssistantResponse(
        answer=answer_text,
        source=source,
        blog_links=search_resp.blog_links,
        video=video_dict,
        videos=videos_list,
    )


# ── Chat (streaming) ─────────────────────────

async def stream_ai_response(
    user_input: str,
    history: List[dict] | None = None,
    provider: str | None = None,
    api_key: str | None = None,
) -> AsyncGenerator[dict, None]:
    """
    Like get_ai_response but yields incremental SSE chunks.

    Yields dicts of shape:
      {"event": "meta",   "data": {source, blog_links, videos}}
      {"event": "token",  "data": {"token": "..."}}
      {"event": "done",   "data": {"full_text": "..."}}
      {"event": "error",  "data": {"message": "..."}}
    """
    search_resp, yt_videos = await _search_and_youtube(user_input)
    augmented_input = _augment_input(user_input, search_resp)
    lc_history = build_lc_history(history or [])

    video_dict = _vid_dict(yt_videos[0]) if yt_videos else None
    videos_list = [_vid_dict(v) for v in yt_videos]

    source = "ddgs"
    llm_error = None

    # ── Try primary AI engine (streaming) ──
    if provider and api_key and provider.lower() in SUPPORTED_PROVIDERS:
        source = provider.lower()

        yield {
            "event": "meta",
            "data": {
                "source": source,
                "blog_links": search_resp.blog_links,
                "video": video_dict,
                "videos": videos_list,
            },
        }

        try:
            llm = create_llm(provider, api_key)
            prompt_template = ChatPromptTemplate.from_messages([
                SystemMessage(content=SYSTEM_PROMPT),
                MessagesPlaceholder(variable_name="history"),
                ("human", "{user_input}"),
            ])
            chain = prompt_template | llm
            full_text = ""

            async for chunk in chain.astream({
                "user_input": augmented_input,
                "history": lc_history,
            }):
                token = chunk.content if hasattr(chunk, "content") else str(chunk)
                if token:
                    full_text += token
                    yield {"event": "token", "data": {"token": token}}

            yield {"event": "done", "data": {"full_text": full_text}}
            return

        except Exception as exc:
            llm_error = str(exc)
            logger.error("AI Engine streaming failed for %s: %s", provider, exc)
            yield {"event": "error", "data": {"message": f"LLM error ({provider}): {llm_error[:500]}"}}

    # ── Fall back to DDGS engine ──
    fallback_text = build_fallback_answer(user_input, search_resp, error_detail=llm_error)
    yield {
        "event": "meta",
        "data": {
            "source": "ddgs",
            "blog_links": search_resp.blog_links,
            "video": video_dict,
            "videos": videos_list,
        },
    }
    yield {"event": "done", "data": {"full_text": fallback_text}}


# ── File analysis ─────────────────────────────

async def get_file_analysis_response(
    user_input: str,
    file_contents: list[dict],
    history: list[dict] | None = None,
    provider: str | None = None,
    api_key: str | None = None,
) -> FileAnalysisResponse:
    """
    Analyze uploaded files (images, text docs, etc.) using the chosen LLM.
    No DDGS fallback — if the API fails due to quota, return a clear error.
    """
    if not provider or not api_key or provider.lower() not in SUPPORTED_PROVIDERS:
        return FileAnalysisResponse(
            answer="⚠️ **Please select an AI model and provide an API key** to analyze files. "
                   "File analysis is not available through DuckDuckGo Search.",
            source="ddgs",
            quota_exceeded=False,
        )

    provider = provider.lower()

    content_parts = []
    for fc in file_contents:
        if fc["type"] == "image_url":
            content_parts.append({
                "type": "image_url",
                "image_url": {"url": fc["data"]},
            })
        elif fc["type"] == "text":
            content_parts.append({
                "type": "text",
                "text": f"--- File: {fc['name']} ---\n{fc['data']}\n--- End of {fc['name']} ---",
            })

    prompt_text = user_input or "Analyze the uploaded content and provide a detailed description or answer."
    content_parts.append({"type": "text", "text": prompt_text})

    lc_history = build_lc_history(history or [])

    try:
        llm = create_llm(provider, api_key)
        messages = [SystemMessage(content=SYSTEM_PROMPT)]
        messages.extend(lc_history)
        messages.append(HumanMessage(content=content_parts))

        result = await llm.ainvoke(messages)
        return FileAnalysisResponse(
            answer=result.content,
            source=provider,
            quota_exceeded=False,
        )

    except Exception as exc:
        logger.error("File analysis failed for %s: %s", provider, exc)
        if is_quota_error(exc):
            return FileAnalysisResponse(
                answer="⚠️ **API Quota Exceeded.** Your API credit or token limit has been reached. "
                       "File analysis cannot be performed. Please check your API provider dashboard "
                       "and ensure you have available credits.",
                source=provider,
                quota_exceeded=True,
            )
        return FileAnalysisResponse(
            answer=f"⚠️ **File analysis failed.** The {PROVIDERS_MAP.get(provider, provider)} API returned an error:\n\n"
                   f"`{str(exc)[:300]}`\n\n"
                   "Please verify your API key is valid and try again.",
            source=provider,
            quota_exceeded=False,
        )
