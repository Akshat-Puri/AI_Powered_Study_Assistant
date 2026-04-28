# ──────────────────────────────────────────────
# Search Service — DuckDuckGo web search
# No API key required
# ──────────────────────────────────────────────
from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from typing import List

from ddgs import DDGS

logger = logging.getLogger(__name__)


@dataclass
class SearchResult:
    title: str
    url: str
    snippet: str


@dataclass
class SearchResponse:
    results: List[SearchResult] = field(default_factory=list)
    blog_links: List[dict] = field(default_factory=list)


async def web_search(query: str, max_results: int = 8) -> SearchResponse:
    """
    Run a DuckDuckGo search in a thread-pool (the library is synchronous)
    and extract blog-quality links.
    """
    loop = asyncio.get_event_loop()
    try:
        raw = await loop.run_in_executor(None, _sync_search, query, max_results)
    except Exception as exc:
        logger.warning("Search failed: %s", exc)
        return SearchResponse()

    results: list[SearchResult] = []
    blog_links: list[dict] = []

    authority_hints = [
        "medium.com", "towardsdatascience.com", "dev.to", "realpython.com",
        "freecodecamp.org", "analyticsvidhya.com", "machinelearningmastery.com",
        "huggingface.co", "arxiv.org", "blog", "tutorial", "guide",
        "geeksforgeeks.org", "stackoverflow.com", "python.org",
        "openai.com", "langchain.com", "docs.",
    ]

    for item in raw:
        sr = SearchResult(
            title=item.get("title", ""),
            url=item.get("href", item.get("link", "")),
            snippet=item.get("body", item.get("snippet", "")),
        )
        results.append(sr)

        url_lower = sr.url.lower()
        if any(h in url_lower for h in authority_hints) and len(blog_links) < 3:
            blog_links.append({"title": sr.title, "url": sr.url})

    if not blog_links and results:
        for r in results[:3]:
            blog_links.append({"title": r.title, "url": r.url})

    return SearchResponse(results=results, blog_links=blog_links[:3])


def _sync_search(query: str, max_results: int) -> list[dict]:
    """Blocking DuckDuckGo search."""
    with DDGS() as ddgs:
        return list(ddgs.text(query, max_results=max_results))
