import os
from pathlib import Path
from typing import Any, Dict
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env", override=False)


def _get_int(name: str, default: int, minimum: int = 0) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return max(minimum, int(raw.strip()))
    except ValueError:
        return default


def _get_float(name: str, default: float, minimum: float = 0.0) -> float:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return max(minimum, float(raw.strip()))
    except ValueError:
        return default


# Subscription & Discovery Hyperparameters (driven by backend/.env)
FREE_TIER_RADIUS_METERS: int = _get_int("FREE_TIER_RADIUS_METERS", 200, minimum=10)
PRO_TIER_RADIUS_METERS: int = _get_int("PRO_TIER_RADIUS_METERS", 1000, minimum=30)
FREE_TIER_MAX_ACTIVE_EVENTS: int = _get_int("FREE_TIER_MAX_ACTIVE_EVENTS", 3, minimum=1)
PRO_ORIGINAL_PRICE_INR: int = _get_int("PRO_ORIGINAL_PRICE_INR", 100, minimum=0)
PRO_OFFER_PRICE_INR: int = _get_int("PRO_OFFER_PRICE_INR", 0, minimum=0)

# Spatial & Lifecycle Hyperparameters
AREA_CLUSTER_DIAMETER_METERS: float = _get_float("AREA_CLUSTER_DIAMETER_METERS", 20.0, minimum=1.0)
AREA_CLUSTER_RADIUS_METERS: float = AREA_CLUSTER_DIAMETER_METERS / 2.0
MAX_EVENTS_IN_AREA_CLUSTER: int = _get_int("MAX_EVENTS_IN_AREA_CLUSTER", 5, minimum=1)
ENDED_EVENT_GRACE_HOURS: float = _get_float("ENDED_EVENT_GRACE_HOURS", 3.0, minimum=0.0)
STARTING_SOON_THRESHOLD_MINUTES: int = _get_int("STARTING_SOON_THRESHOLD_MINUTES", 45, minimum=5)
HOST_DELETE_WINDOW_MINUTES: int = _get_int("HOST_DELETE_WINDOW_MINUTES", 30, minimum=1)

# Uploads
MAX_BANNER_SIZE_MB: int = _get_int("MAX_BANNER_SIZE_MB", 5, minimum=1)
MAX_BANNER_BYTES: int = MAX_BANNER_SIZE_MB * 1024 * 1024


def get_public_config() -> Dict[str, Any]:
    """Return non-secret hyperparameters so the frontend stays synced with backend/.env."""
    return {
        "free_tier_radius_meters": FREE_TIER_RADIUS_METERS,
        "pro_tier_radius_meters": PRO_TIER_RADIUS_METERS,
        "free_tier_max_active_events": FREE_TIER_MAX_ACTIVE_EVENTS,
        "pro_original_price_inr": PRO_ORIGINAL_PRICE_INR,
        "pro_offer_price_inr": PRO_OFFER_PRICE_INR,
        "area_cluster_diameter_meters": AREA_CLUSTER_DIAMETER_METERS,
        "max_events_in_area_cluster": MAX_EVENTS_IN_AREA_CLUSTER,
        "ended_event_grace_hours": ENDED_EVENT_GRACE_HOURS,
        "starting_soon_threshold_minutes": STARTING_SOON_THRESHOLD_MINUTES,
        "host_delete_window_minutes": HOST_DELETE_WINDOW_MINUTES,
        "max_banner_size_mb": MAX_BANNER_SIZE_MB,
    }
