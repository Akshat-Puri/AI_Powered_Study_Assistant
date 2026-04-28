# ──────────────────────────────────────────────
# Fallback Engine — DuckDuckGo-based fallback
# Uses search & YouTube services when LLM is unavailable
# ──────────────────────────────────────────────
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import List, Optional

from app.src.services.search_service import web_search, SearchResponse, SearchResult
from app.src.services.youtube_service import find_top_videos, YouTubeVideo

logger = logging.getLogger(__name__)


@dataclass
class FallbackResponse:
    """Response assembled entirely from web search (no LLM)."""
    answer: str
    source: str = "ddgs"
    blog_links: List[dict] = field(default_factory=list)
    video: Optional[dict] = None
    videos: List[dict] = field(default_factory=list)


def _vid_dict(v: YouTubeVideo) -> dict:
    """Convert a YouTubeVideo dataclass to a plain dict."""
    return {
        "video_id": v.video_id,
        "title": v.title,
        "channel": v.channel,
        "duration": v.duration,
        "views": v.views,
        "thumbnail": v.thumbnail,
        "url": v.url,
    }


def build_fallback_answer(
    query: str,
    search_resp: SearchResponse,
    *,
    error_detail: str | None = None,
) -> str:
    """
    Build a useful Markdown response from DuckDuckGo search results
    when the LLM is unavailable (no key, bad key, quota exceeded, etc.).
    """
    lines = [
        "⚠️ **AI generation is temporarily unavailable.** "
        "Falling back to **DuckDuckGo Search** results.\n",
    ]

    if error_detail:
        detail = error_detail[:400]
        lines.append(f"**Error detail:** `{detail}`\n")

    if search_resp.results:
        lines.append(f"Here's what I found on the web for **{query}**:\n")
        for r in search_resp.results[:5]:
            lines.append(f"- **[{r.title}]({r.url})** — {r.snippet}")
        lines.append(
            "\nPlease check your API key and try again to restore full AI-powered answers."
        )
    else:
        lines.append(
            "I couldn't reach the search engine either. "
            "Please check your internet connection and API key, then try again."
        )

    return "\n".join(lines)


async def get_fallback_response(
    user_input: str,
    *,
    error_detail: str | None = None,
    search_resp: SearchResponse | None = None,
    yt_videos: List[YouTubeVideo] | None = None,
) -> FallbackResponse:
    """
    Full fallback pipeline: run web search + YouTube (if not already provided),
    then assemble a search-results-based answer.
    """
    # Use pre-fetched results if available, otherwise fetch
    if search_resp is None:
        search_resp = await web_search(user_input)
    if yt_videos is None:
        yt_videos = await find_top_videos(user_input, max_videos=6)

    answer = build_fallback_answer(user_input, search_resp, error_detail=error_detail)
    video_dict = _vid_dict(yt_videos[0]) if yt_videos else None
    videos_list = [_vid_dict(v) for v in yt_videos]

    return FallbackResponse(
        answer=answer,
        source="ddgs",
        blog_links=search_resp.blog_links,
        video=video_dict,
        videos=videos_list,
    )
