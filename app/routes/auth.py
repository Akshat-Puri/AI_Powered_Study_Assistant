# ──────────────────────────────────────────────
# Auth Routes — /auth/*
# ──────────────────────────────────────────────
from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, Depends, Form, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.src.models.database import get_db
from app.src.models.models import User
from app.src.models.schemas import RegisterIn, LoginIn, AuthOut, UserProfile
from app.src.services.auth_service import (
    hash_password, generate_token, validate_token, invalidate_token,
)

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/auth/register", response_model=AuthOut)
async def register(payload: RegisterIn, db: AsyncSession = Depends(get_db)):
    """Register a new user with email + password."""
    stmt = select(User).where(User.email == payload.email)
    result = await db.execute(stmt)
    if result.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        email=payload.email,
        display_name=payload.display_name or payload.email.split("@")[0],
        password_hash=hash_password(payload.password),
        auth_provider="email",
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = generate_token(user.id)
    return AuthOut(
        token=token,
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
        auth_provider="email",
    )


@router.post("/auth/login", response_model=AuthOut)
async def login(payload: LoginIn, db: AsyncSession = Depends(get_db)):
    """Login with email + password."""
    stmt = select(User).where(User.email == payload.email)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    if not user or user.password_hash != hash_password(payload.password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = generate_token(user.id)
    return AuthOut(
        token=token,
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
        avatar_url=user.avatar_url,
        auth_provider=user.auth_provider,
    )


@router.post("/auth/oauth")
async def oauth_login(
    provider: str = Form(...),
    email: str = Form(...),
    display_name: str = Form(""),
    oauth_id: str = Form(""),
    avatar_url: str = Form(""),
    db: AsyncSession = Depends(get_db),
):
    """
    OAuth callback handler. The frontend obtains the OAuth token from
    Google/GitHub, extracts user info, and posts it here.
    In production, validate the OAuth token server-side.
    """
    if provider not in ("google", "github"):
        raise HTTPException(status_code=400, detail="Unsupported OAuth provider")

    stmt = select(User).where(User.email == email)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if user:
        if display_name:
            user.display_name = display_name
        if avatar_url:
            user.avatar_url = avatar_url
        if oauth_id:
            user.oauth_id = oauth_id
    else:
        user = User(
            email=email,
            display_name=display_name or email.split("@")[0],
            auth_provider=provider,
            oauth_id=oauth_id,
            avatar_url=avatar_url,
        )
        db.add(user)

    await db.commit()
    await db.refresh(user)

    token = generate_token(user.id)
    return AuthOut(
        token=token,
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
        avatar_url=user.avatar_url,
        auth_provider=user.auth_provider,
    )


@router.get("/auth/me")
async def get_current_user(token: str, db: AsyncSession = Depends(get_db)):
    """Get current user profile from token."""
    user_id = validate_token(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return UserProfile(
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
        avatar_url=user.avatar_url,
        auth_provider=user.auth_provider,
    )


@router.post("/auth/logout")
async def logout(token: str = Form("")):
    """Invalidate a session token."""
    invalidate_token(token)
    return {"ok": True}
