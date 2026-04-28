# ──────────────────────────────────────────────
# Auth Service — Token management & password hashing
# Single Responsibility: Authentication logic
# ──────────────────────────────────────────────
from __future__ import annotations

import hashlib
import secrets
import time
from typing import Optional

# Simple token store (in-memory for demo; use Redis/JWT in production)
_TOKEN_STORE: dict[str, dict] = {}  # token -> {user_id, expires}

TOKEN_EXPIRY = 86400 * 7  # 7 days


def hash_password(password: str) -> str:
    """Simple password hashing (use bcrypt in production)."""
    salt = "study_assistant_salt_v1"
    return hashlib.sha256(f"{salt}:{password}".encode()).hexdigest()


def generate_token(user_id: str) -> str:
    """Generate a session token and store it."""
    token = secrets.token_urlsafe(48)
    _TOKEN_STORE[token] = {"user_id": user_id, "expires": time.time() + TOKEN_EXPIRY}
    return token


def validate_token(token: str) -> Optional[str]:
    """Returns user_id if token is valid, else None."""
    entry = _TOKEN_STORE.get(token)
    if not entry:
        return None
    if time.time() > entry["expires"]:
        del _TOKEN_STORE[token]
        return None
    return entry["user_id"]


def invalidate_token(token: str) -> None:
    """Remove a token (logout)."""
    _TOKEN_STORE.pop(token, None)
