"""JWT authentication for REST endpoints and WebSocket connections."""

from __future__ import annotations

import hmac
import time
from typing import Any, Dict

import jwt
from fastapi import Depends, HTTPException, Query, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import Settings, get_settings


def _active_settings(request: Request) -> Settings:
    runtime = getattr(request.app.state, "runtime", None)
    if runtime is not None and getattr(runtime, "settings", None) is not None:
        return runtime.settings
    return get_settings()

bearer_scheme = HTTPBearer(auto_error=False)
ALGORITHM = "HS256"


def verify_credentials(username: str, password: str, settings: Settings) -> bool:
    user_ok = hmac.compare_digest(username.encode("utf-8"), settings.robot_dev_username.encode("utf-8"))
    pass_ok = hmac.compare_digest(password.encode("utf-8"), settings.robot_dev_password.encode("utf-8"))
    return user_ok and pass_ok


def create_access_token(username: str, settings: Settings) -> tuple[str, int]:
    expires_in = settings.robot_jwt_expire_minutes * 60
    now = int(time.time())
    payload: Dict[str, Any] = {
        "sub": username,
        "iat": now,
        "exp": now + expires_in,
    }
    token = jwt.encode(payload, settings.robot_jwt_secret, algorithm=ALGORITHM)
    return token, expires_in


def decode_token(token: str, settings: Settings) -> Dict[str, Any]:
    try:
        return jwt.decode(token, settings.robot_jwt_secret, algorithms=[ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def require_auth(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> Dict[str, Any]:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return decode_token(credentials.credentials, _active_settings(request))


def require_media_auth(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    token: str | None = Query(default=None),
) -> Dict[str, Any]:
    """Allows Bearer header or ?token= for <img> MJPEG streams."""
    raw = credentials.credentials if credentials and credentials.credentials else token
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    return decode_token(raw, _active_settings(request))
