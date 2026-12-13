from fastapi import APIRouter
from app.core.config import get_public_config

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/config")
def public_config() -> dict:
    """Expose non-secret app hyperparameters configured in backend/.env."""
    return get_public_config()
