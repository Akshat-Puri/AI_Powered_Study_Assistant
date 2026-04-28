# ──────────────────────────────────────────────
# YouTube Service — Video search via DuckDuckGo
# No API key required (site:youtube.com search)
# ──────────────────────────────────────────────
from __future__ import annotations

import asyncio
import logging
import re
from dataclasses import dataclass
from typing import List, Optional
from urllib.parse import urlparse, parse_qs

from ddgs import DDGS

logger = logging.getLogger(__name__)


@dataclass
class YouTubeVideo:
    video_id: str
    title: str
    channel: str
    duration: str
    views: str
    thumbnail: str
    url: str


async def find_top_video(query: str) -> Optional[YouTubeVideo]:
    """Return the single best YouTube result, or None on failure."""
    loop = asyncio.get_event_loop()
    try:
        return await loop.run_in_executor(None, _sync_yt_search, query)
    except Exception as exc:
        logger.warning("YouTube search failed: %s", exc)
        return None


async def find_top_videos(query: str, max_videos: int = 6) -> List[YouTubeVideo]:
    """Return up to *max_videos* unique YouTube results."""
    loop = asyncio.get_event_loop()
    try:
        return await loop.run_in_executor(
            None, _sync_yt_search_multi, query, max_videos
        )
    except Exception as exc:
        logger.warning("YouTube multi-search failed: %s", exc)
        return []


def _extract_video_id(url: str) -> Optional[str]:
    """Extract YouTube video ID from various URL formats."""
    parsed = urlparse(url)
    if parsed.hostname in ("www.youtube.com", "youtube.com"):
        if parsed.path == "/watch":
            return parse_qs(parsed.query).get("v", [None])[0]
        parts = parsed.path.strip("/").split("/")
        if len(parts) >= 2 and parts[0] in ("shorts", "embed"):
            return parts[1]
    elif parsed.hostname == "youtu.be":
        return parsed.path.strip("/")
    return None


def _sync_yt_search(query: str) -> Optional[YouTubeVideo]:
    """Blocking YouTube search — returns the first video result."""
    videos = _sync_yt_search_multi(query, 1)
    return videos[0] if videos else None


def _sync_yt_search_multi(query: str, max_videos: int = 6) -> List[YouTubeVideo]:
    """Blocking YouTube search — returns up to *max_videos* unique results."""
    with DDGS() as ddgs:
        results = list(ddgs.text(
            f"site:youtube.com {query} tutorial explanation",
            max_results=max_videos + 5,
        ))

    if not results:
        return []

    seen_ids: set[str] = set()
    videos: List[YouTubeVideo] = []

    for item in results:
        if len(videos) >= max_videos:
            break

        href = item.get("href", "")
        video_id = _extract_video_id(href)
        if not video_id or video_id in seen_ids:
            continue
        seen_ids.add(video_id)

        title = item.get("title", "").replace(" - YouTube", "").strip()
        body = item.get("body", "")
        views = ""
        views_match = re.search(r"Views([\d,.]+[KMB]?)", body)
        if views_match:
            views = views_match.group(1) + " views"

        videos.append(YouTubeVideo(
            video_id=video_id,
            title=title,
            channel="",
            duration="",
            views=views,
            thumbnail=f"https://img.youtube.com/vi/{video_id}/mqdefault.jpg",
            url=f"https://www.youtube.com/watch?v={video_id}",
        ))

    return videos
