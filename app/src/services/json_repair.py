# ──────────────────────────────────────────────
# JSON Repair — Parse & fix malformed LLM JSON output
# ──────────────────────────────────────────────
from __future__ import annotations

import json
import re


def extract_json(raw: str) -> str:
    """Strip markdown fences and leading/trailing noise around JSON."""
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
    for i, ch in enumerate(raw):
        if ch in ('{', '['):
            raw = raw[i:]
            break
    for i in range(len(raw) - 1, -1, -1):
        if raw[i] in ('}', ']'):
            raw = raw[:i + 1]
            break
    return raw


def repair_json(raw: str) -> dict | list:
    """
    Attempt to parse JSON from LLM output, applying repairs for common issues:
    - Markdown fences
    - Trailing commas
    - Single quotes instead of double quotes
    - Truncated output (unclosed brackets)
    - Control characters
    """
    raw = extract_json(raw)

    # 1. Try direct parse first
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass

    # 2. Remove trailing commas before } or ]
    cleaned = re.sub(r',\s*([}\]])', r'\1', raw)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # 3. Try fixing single quotes → double quotes
    sq_fixed = cleaned.replace("\\'", "__ESCAPED_SQ__")
    sq_fixed = re.sub(r"'([^']*?)'", r'"\1"', sq_fixed)
    sq_fixed = sq_fixed.replace("__ESCAPED_SQ__", "\\'")
    try:
        return json.loads(sq_fixed)
    except json.JSONDecodeError:
        pass

    # 4. Try closing unclosed brackets (truncated output)
    repaired = cleaned
    open_braces = repaired.count('{') - repaired.count('}')
    open_brackets = repaired.count('[') - repaired.count(']')
    if open_braces > 0 or open_brackets > 0:
        last_comma = repaired.rfind(',')
        if last_comma > 0:
            repaired = repaired[:last_comma]
        repaired += '}' * max(0, open_braces) + ']' * max(0, open_brackets)
    try:
        return json.loads(repaired)
    except json.JSONDecodeError:
        pass

    # 5. Remove control characters and retry
    no_ctrl = re.sub(r'[\x00-\x1f]+', ' ', cleaned)
    try:
        return json.loads(no_ctrl)
    except json.JSONDecodeError:
        pass

    # 6. Give up — raise with useful context
    raise json.JSONDecodeError(
        f"Could not parse LLM JSON output (len={len(raw)}): {raw[:120]}...",
        raw, 0
    )
