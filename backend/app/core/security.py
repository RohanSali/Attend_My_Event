from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from .firebase import firebase_auth

bearer_scheme = HTTPBearer(auto_error=False)


def is_admin_claims(decoded_token: dict) -> bool:
    """Check Firebase custom claims for admin access."""
    return bool(
        decoded_token.get("admin") is True
        or decoded_token.get("role") == "admin"
    )


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    """Verify Firebase ID token and return decoded token claims."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHENTICATED", "message": "Authentication required."},
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = credentials.credentials
    try:
        decoded_token = firebase_auth.verify_id_token(token)
        return decoded_token
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Invalid or expired Firebase token."},
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


async def get_current_uid(
    user: dict = Depends(get_current_user),
) -> str:
    return user["uid"]


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[dict]:
    if not credentials or not credentials.credentials:
        return None
    try:
        return firebase_auth.verify_id_token(credentials.credentials)
    except Exception:
        return None


async def get_optional_uid(
    user: Optional[dict] = Depends(get_optional_user),
) -> Optional[str]:
    if not user:
        return None
    return user.get("uid")


async def require_admin(
    user: dict = Depends(get_current_user),
) -> dict:
    """Enforce Firebase Auth Custom Claims admin privilege."""
    if not is_admin_claims(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "ADMIN_REQUIRED",
                "message": "Administrator privileges (Firebase custom claim) are required.",
            },
        )
    return user
