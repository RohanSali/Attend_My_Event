from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.config import (
    AREA_CLUSTER_DIAMETER_METERS,
    FREE_TIER_MAX_ACTIVE_EVENTS,
    FREE_TIER_RADIUS_METERS,
    PRO_OFFER_PRICE_INR,
)
from app.core.security import (
    get_current_uid,
    get_current_user,
    get_optional_uid,
    is_admin_claims,
)
from app.repositories import events_repo, users_repo
from app.schemas.events import (
    AreaDensityResponse,
    EngagementResponse,
    EventCreate,
    EventResponse,
    EventUpdate,
)

router = APIRouter(prefix="/events", tags=["events"])


def _assert_owner_or_admin(event: dict, user: dict) -> None:
    if event.get("host_uid") != user["uid"] and not is_admin_claims(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "You do not own this event."},
        )


@router.get("", response_model=List[EventResponse])
def list_events(
    category: Optional[str] = Query(default=None),
    limit: int = Query(default=200, ge=1, le=300),
    lat: Optional[float] = Query(default=None, ge=-90, le=90),
    lng: Optional[float] = Query(default=None, ge=-180, le=180),
    radius_m: Optional[float] = Query(default=None, ge=10, le=100000),
    current_uid: Optional[str] = Depends(get_optional_uid),
) -> list:
    """
    List published public events excluding events ended past grace hours.
    Enforces subscription discovery radius for other hosts' events while always
    returning the current user's own hosted events (even in Free tier).
    """
    effective_radius: Optional[float] = None
    if lat is not None and lng is not None:
        sub = users_repo.get_user_subscription(current_uid)
        allowed_radius = float(sub.get("radius_meters", FREE_TIER_RADIUS_METERS))
        if radius_m is not None:
            effective_radius = min(float(radius_m), allowed_radius)
        else:
            effective_radius = allowed_radius

    return events_repo.list_public_events(
        category=category,
        limit=limit,
        center_lat=lat,
        center_lng=lng,
        max_radius_meters=effective_radius,
        viewer_uid=current_uid,
    )


@router.get("/area-check", response_model=AreaDensityResponse)
def check_area_density(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    exclude_event_id: Optional[str] = Query(default=None),
) -> dict:
    """Check how many active events currently occupy this area cluster circle."""
    return events_repo.check_20m_area_density(
        lat=lat, lng=lng, exclude_event_id=exclude_event_id
    )


@router.get("/mine", response_model=List[EventResponse])
def list_my_events(uid: str = Depends(get_current_uid)) -> list:
    """List all events created by the logged-in user."""
    return events_repo.list_host_events(host_uid=uid)


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: str,
    current_uid: Optional[str] = Depends(get_optional_uid),
) -> dict:
    ev = events_repo.get_event(event_id, viewer_uid=current_uid)
    if not ev:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
    if ev.get("visibility") == "private" or ev.get("status") == "draft":
        if not current_uid or ev.get("host_uid") != current_uid:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "FORBIDDEN",
                    "message": "This event is private or unavailable.",
                },
            )
    return ev


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    body: EventCreate,
    user: dict = Depends(get_current_user),
) -> dict:
    """Create a new event, enforcing configured spatial area cap and tier limits."""
    uid = user["uid"]
    sub = users_repo.get_user_subscription(uid)
    tier = sub.get("tier", "free")

    density = events_repo.check_20m_area_density(
        lat=body.location.lat,
        lng=body.location.lng,
    )
    if not density["can_host"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "AREA_EVENT_LIMIT_REACHED",
                "message": (
                    f"Maximum {density['max_allowed']} active events are allowed within any "
                    f"{int(AREA_CLUSTER_DIAMETER_METERS)}-meter area. Please pick a nearby location "
                    "or wait until an existing event ends."
                ),
            },
        )

    if tier == "free" and not is_admin_claims(user):
        hosted = events_repo.list_host_events(uid)
        active_hosted = [
            e
            for e in hosted
            if e.get("status") == "published" and not events_repo.is_expired_after_grace(e)
        ]
        if len(active_hosted) >= FREE_TIER_MAX_ACTIVE_EVENTS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "FREE_HOST_LIMIT_REACHED",
                    "message": (
                        f"Free plan supports up to {FREE_TIER_MAX_ACTIVE_EVENTS} active hosted events at once. "
                        f"Upgrade to Pro (currently ₹{PRO_OFFER_PRICE_INR} Launch Offer!) for unlimited hosting."
                    ),
                },
            )

    host_name = user.get("name") or user.get("display_name")
    prof = users_repo.get_profile(uid)
    if prof and prof.get("display_name"):
        host_name = prof["display_name"]
    elif not host_name:
        host_name = user.get("email", "").split("@")[0] or "Event Host"

    payload = body.model_dump(mode="json")
    payload["start_at"] = body.start_at.isoformat()
    payload["end_at"] = body.end_at.isoformat()
    payload["location"] = {"lat": body.location.lat, "lng": body.location.lng}

    return events_repo.create_event(
        host_uid=uid,
        host_name=host_name,
        host_tier=tier,
        payload=payload,
    )


@router.patch("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: str,
    body: EventUpdate,
    user: dict = Depends(get_current_user),
) -> dict:
    """Update event by its owner or admin."""
    ev = events_repo.get_event(event_id)
    if not ev:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
    _assert_owner_or_admin(ev, user)

    updates = {
        k: v
        for k, v in body.model_dump(mode="json", exclude_unset=True).items()
        if v is not None
    }
    if body.start_at:
        updates["start_at"] = body.start_at.isoformat()
    if body.end_at:
        updates["end_at"] = body.end_at.isoformat()
    if body.location:
        density = events_repo.check_20m_area_density(
            lat=body.location.lat,
            lng=body.location.lng,
            exclude_event_id=event_id,
        )
        if not density["can_host"]:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "AREA_EVENT_LIMIT_REACHED",
                    "message": (
                        f"Maximum {density['max_allowed']} active events are allowed within any "
                        f"{int(AREA_CLUSTER_DIAMETER_METERS)}-meter area."
                    ),
                },
            )
        updates["location"] = {"lat": body.location.lat, "lng": body.location.lng}

    updated = events_repo.update_event(event_id, updates)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "UPDATE_FAILED", "message": "Failed to update event."},
        )
    return updated


@router.post("/{event_id}/cancel", response_model=EventResponse)
def cancel_event(
    event_id: str,
    user: dict = Depends(get_current_user),
) -> dict:
    ev = events_repo.get_event(event_id)
    if not ev:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
    _assert_owner_or_admin(ev, user)
    updated = events_repo.cancel_event(event_id)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "CANCEL_FAILED", "message": "Failed to cancel event."},
        )
    return updated


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: str,
    user: dict = Depends(get_current_user),
) -> None:
    ev = events_repo.get_event(event_id)
    if not ev:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
    _assert_owner_or_admin(ev, user)
    events_repo.delete_event(event_id, cleanup_banner=True)


# --- Per-User Deduplicated Engagement Endpoints (Max 1 count per user) ---


@router.post("/{event_id}/view", response_model=EngagementResponse)
def record_event_view(
    event_id: str,
    current_uid: Optional[str] = Depends(get_optional_uid),
) -> dict:
    """Increment views_count strictly once per unique authenticated user."""
    res = events_repo.record_unique_view(event_id=event_id, uid=current_uid)
    if res is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
    return {"event_id": event_id, "views_count": res["views_count"]}


@router.post("/{event_id}/share", response_model=EngagementResponse)
def record_event_share(
    event_id: str,
    current_uid: Optional[str] = Depends(get_optional_uid),
) -> dict:
    """Increment shares_count strictly once per unique authenticated user."""
    res = events_repo.record_unique_share(event_id=event_id, uid=current_uid)
    if res is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
    return {"event_id": event_id, "shares_count": res["shares_count"]}


@router.post("/{event_id}/interested", response_model=EngagementResponse)
def toggle_event_interested(
    event_id: str,
    user: dict = Depends(get_current_user),
) -> dict:
    """Toggle authenticated user's 'Interested' state (strictly 0 or 1 per user)."""
    uid = user["uid"]
    display_name = user.get("name") or user.get("email", "").split("@")[0] or "Attendee"
    res = events_repo.toggle_interested(
        event_id=event_id,
        uid=uid,
        display_name=display_name,
    )
    if res is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
    return {
        "event_id": event_id,
        "is_interested": res["is_interested"],
        "interested_count": res["interested_count"],
    }
