from fastapi import APIRouter, Depends, HTTPException, status
from app.core.config import PRO_OFFER_PRICE_INR
from app.core.security import get_current_user, is_admin_claims
from app.repositories import users_repo
from app.schemas.users import (
    ProfileResponse,
    ProfileUpdate,
    SubscriptionUpdateRequest,
)

router = APIRouter(prefix="/me", tags=["users"])


@router.get("", response_model=ProfileResponse)
def get_my_profile(
    user: dict = Depends(get_current_user),
) -> dict:
    """Retrieve profile + subscription tier + admin claim status of current user."""
    uid = user["uid"]
    admin_flag = is_admin_claims(user)
    profile = users_repo.get_profile(uid, is_admin=admin_flag)
    if not profile:
        profile = users_repo.get_or_create_profile(
            uid=uid,
            email=user.get("email"),
            display_name=user.get("name") or user.get("display_name"),
            photo_url=user.get("picture"),
            is_admin=admin_flag,
        )
    return profile


@router.post("", response_model=ProfileResponse)
def sync_my_profile(
    body: ProfileUpdate,
    user: dict = Depends(get_current_user),
) -> dict:
    """Ensure user profile exists in Firestore and optionally sync basic display fields."""
    uid = user["uid"]
    admin_flag = is_admin_claims(user)
    profile = users_repo.get_or_create_profile(
        uid=uid,
        email=user.get("email"),
        display_name=body.display_name or user.get("name"),
        photo_url=body.photo_url or user.get("picture"),
        is_admin=admin_flag,
    )
    updates = {
        k: v
        for k, v in body.model_dump(exclude_unset=True).items()
        if v is not None and v != ""
    }
    # Only backfill display_name/photo_url if currently blank so user edits aren't overwritten
    safe_sync = {}
    if updates.get("display_name") and not profile.get("display_name"):
        safe_sync["display_name"] = updates["display_name"]
    if updates.get("photo_url") and not profile.get("photo_url"):
        safe_sync["photo_url"] = updates["photo_url"]
    if safe_sync:
        profile = users_repo.update_profile(uid, safe_sync, is_admin=admin_flag) or profile
    return profile


@router.patch("", response_model=ProfileResponse)
def update_my_profile(
    body: ProfileUpdate,
    user: dict = Depends(get_current_user),
) -> dict:
    """Update permitted profile fields (display_name, city, age, bio, photo_url)."""
    uid = user["uid"]
    admin_flag = is_admin_claims(user)
    updates = body.model_dump(exclude_unset=True)
    updated = users_repo.update_profile(uid, updates, is_admin=admin_flag)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Profile not found."},
        )
    return updated


@router.post("/subscription", response_model=ProfileResponse)
def update_my_subscription(
    body: SubscriptionUpdateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    """
    Upgrade to Pro (while Launch Offer is ₹0/mo) or switch back to Free tier.
    Prevents bypassing paid billing if PRO_OFFER_PRICE_INR is raised above 0 later.
    """
    uid = user["uid"]
    admin_flag = is_admin_claims(user)
    if body.tier == "paid" and PRO_OFFER_PRICE_INR > 0 and not admin_flag:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "code": "PAYMENT_REQUIRED",
                "message": "Direct Pro activation is only available during the ₹0 Launch Offer.",
            },
        )
    return users_repo.update_subscription(
        uid=uid,
        tier=body.tier,
        email=user.get("email"),
        display_name=user.get("name"),
        is_admin=admin_flag,
    )
