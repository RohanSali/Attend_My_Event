from datetime import datetime, timezone
from typing import Any, Dict, Optional
from ..core.config import (
    FREE_TIER_RADIUS_METERS,
    PRO_OFFER_PRICE_INR,
    PRO_ORIGINAL_PRICE_INR,
    PRO_TIER_RADIUS_METERS,
)
from ..core.firebase import db

USERS_COLLECTION = "users"


def _tier_config() -> Dict[str, Dict[str, Any]]:
    return {
        "free": {
            "tier": "free",
            "status": "active",
            "radius_meters": FREE_TIER_RADIUS_METERS,
            "can_change_area": False,
            "original_price_inr": 0,
            "current_price_inr": 0,
            "offer_label": "Free Forever",
        },
        "paid": {
            "tier": "paid",
            "status": "active",
            "radius_meters": PRO_TIER_RADIUS_METERS,
            "can_change_area": True,
            "original_price_inr": PRO_ORIGINAL_PRICE_INR,
            "current_price_inr": PRO_OFFER_PRICE_INR,
            "offer_label": f"Launch Offer - ₹{PRO_OFFER_PRICE_INR}/mo (Reg. ₹{PRO_ORIGINAL_PRICE_INR}/mo)",
        },
    }


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_subscription(raw_sub: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    tiers = _tier_config()
    tier = (raw_sub or {}).get("tier", "free")
    if tier not in tiers:
        tier = "free"
    # Always inherit live env hyperparameters (radius_meters, prices) for this tier
    base = dict(tiers[tier])
    if raw_sub:
        base["started_at"] = raw_sub.get("started_at")
        base["updated_at"] = raw_sub.get("updated_at")
        base["status"] = raw_sub.get("status", "active")
    return base


def _normalize_profile(uid: str, data: Dict[str, Any], is_admin: bool = False) -> Dict[str, Any]:
    result = dict(data or {})
    result["uid"] = uid
    result["is_admin"] = is_admin
    result["subscription"] = normalize_subscription(result.get("subscription"))
    for key in ("created_at", "updated_at"):
        val = result.get(key)
        if hasattr(val, "isoformat"):
            result[key] = val.isoformat()
    return result


def get_profile(uid: str, is_admin: bool = False) -> Optional[Dict[str, Any]]:
    doc = db.collection(USERS_COLLECTION).document(uid).get()
    if not doc.exists:
        return None
    return _normalize_profile(uid, doc.to_dict() or {}, is_admin=is_admin)


def get_or_create_profile(
    uid: str,
    email: Optional[str] = None,
    display_name: Optional[str] = None,
    photo_url: Optional[str] = None,
    is_admin: bool = False,
) -> Dict[str, Any]:
    tiers = _tier_config()
    ref = db.collection(USERS_COLLECTION).document(uid)
    doc = ref.get()
    if doc.exists:
        data = doc.to_dict() or {}
        if "subscription" not in data:
            now = _now_iso()
            sub = {**tiers["free"], "started_at": now, "updated_at": now}
            ref.update({"subscription": sub, "updated_at": now})
            data["subscription"] = sub
        return _normalize_profile(uid, data, is_admin=is_admin)

    now = _now_iso()
    profile = {
        "uid": uid,
        "email": email,
        "display_name": display_name or (email.split("@")[0] if email else "User"),
        "city": "",
        "age": None,
        "bio": "",
        "photo_url": photo_url,
        "subscription": {
            **tiers["free"],
            "started_at": now,
            "updated_at": now,
        },
        "created_at": now,
        "updated_at": now,
    }
    ref.set(profile)
    return _normalize_profile(uid, profile, is_admin=is_admin)


def update_profile(
    uid: str,
    updates: Dict[str, Any],
    is_admin: bool = False,
) -> Optional[Dict[str, Any]]:
    tiers = _tier_config()
    safe_updates = {
        k: v
        for k, v in updates.items()
        if k in {"display_name", "city", "age", "bio", "photo_url"}
    }
    ref = db.collection(USERS_COLLECTION).document(uid)
    doc = ref.get()
    now = _now_iso()
    if not doc.exists:
        profile = {
            "uid": uid,
            "subscription": {**tiers["free"], "started_at": now, "updated_at": now},
            "created_at": now,
            "updated_at": now,
            **safe_updates,
        }
        ref.set(profile)
        return _normalize_profile(uid, profile, is_admin=is_admin)

    safe_updates["updated_at"] = now
    ref.update(safe_updates)
    return _normalize_profile(uid, ref.get().to_dict() or {}, is_admin=is_admin)


def update_subscription(
    uid: str,
    tier: str,
    email: Optional[str] = None,
    display_name: Optional[str] = None,
    is_admin: bool = False,
) -> Dict[str, Any]:
    tiers = _tier_config()
    if tier not in tiers:
        tier = "free"
    get_or_create_profile(uid=uid, email=email, display_name=display_name, is_admin=is_admin)
    ref = db.collection(USERS_COLLECTION).document(uid)
    now = _now_iso()
    new_sub = {
        **tiers[tier],
        "started_at": now,
        "updated_at": now,
    }
    ref.update({"subscription": new_sub, "updated_at": now})
    return _normalize_profile(uid, ref.get().to_dict() or {}, is_admin=is_admin)


def get_user_subscription(uid: Optional[str]) -> Dict[str, Any]:
    tiers = _tier_config()
    if not uid:
        return dict(tiers["free"])
    profile = get_profile(uid)
    if not profile:
        return dict(tiers["free"])
    return normalize_subscription(profile.get("subscription"))


def count_users_by_tier() -> Dict[str, int]:
    total = 0
    paid = 0
    for doc in db.collection(USERS_COLLECTION).stream():
        total += 1
        data = doc.to_dict() or {}
        sub = data.get("subscription") or {}
        if sub.get("tier") == "paid":
            paid += 1
    return {"total_users": total, "paid_users": paid, "free_users": max(0, total - paid)}
