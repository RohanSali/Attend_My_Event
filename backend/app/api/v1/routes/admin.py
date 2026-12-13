import re
from typing import List, Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.security import require_admin
from app.repositories import events_repo, users_repo
from app.services.imagekit_service import delete_imagekit_file
from app.schemas.events import (
    EventCreate,
    EventResponse,
    EventUpdate,
    MonthlyBulkDeletePreview,
    MonthlyBulkDeleteResult,
)

router = APIRouter(prefix="/admin", tags=["admin"])

MONTH_PATTERN = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


def _validate_month(month: str) -> str:
    if not MONTH_PATTERN.match(month):
        raise HTTPException(
            status_code=422,
            detail={
                "code": "INVALID_MONTH_FORMAT",
                "message": "Month must be formatted as YYYY-MM (e.g. 2026-12).",
            },
        )
    return month


@router.get("/stats")
def admin_stats(_admin: dict = Depends(require_admin)) -> dict:
    """Dataset summary stats & monthly breakdown for the /admin82ohan panel."""
    ev_stats = events_repo.get_admin_stats()
    user_stats = users_repo.count_users_by_tier()
    return {**ev_stats, **user_stats}


@router.get("/events", response_model=List[EventResponse])
def admin_list_events(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default="all", alias="status"),
    month: Optional[str] = Query(default=None),
    basis: Literal["start_at", "created_at"] = Query(default="start_at"),
    _admin: dict = Depends(require_admin),
) -> list:
    """List ALL events directly from Firestore (including ended, drafts, private, cancelled)."""
    return events_repo.list_all_events_admin(
        search=search,
        category=category,
        status_filter=status_filter,
        month=month,
        basis=basis,
    )


@router.post("/events", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def admin_create_event(
    body: EventCreate,
    admin: dict = Depends(require_admin),
) -> dict:
    """Create an event directly from the admin panel."""
    payload = body.model_dump(mode="json")
    payload["start_at"] = body.start_at.isoformat()
    payload["end_at"] = body.end_at.isoformat()
    payload["location"] = {"lat": body.location.lat, "lng": body.location.lng}
    return events_repo.create_event(
        host_uid=admin["uid"],
        host_name=admin.get("name") or admin.get("email", "Admin"),
        host_tier="paid",
        payload=payload,
    )


@router.get("/events/bulk/month/preview", response_model=MonthlyBulkDeletePreview)
def admin_preview_monthly_delete(
    month: str = Query(..., description="Month in YYYY-MM format"),
    basis: Literal["start_at", "created_at"] = Query(default="start_at"),
    _admin: dict = Depends(require_admin),
) -> dict:
    """Preview which events will be removed by a monthly bulk cleanup."""
    _validate_month(month)
    matches = events_repo.list_all_events_admin(month=month, basis=basis)
    return {
        "month": month,
        "basis": basis,
        "count": len(matches),
        "events": matches,
    }


@router.delete("/events/bulk/month", response_model=MonthlyBulkDeleteResult)
def admin_delete_monthly_events(
    month: str = Query(..., description="Month in YYYY-MM format"),
    basis: Literal["start_at", "created_at"] = Query(default="start_at"),
    _admin: dict = Depends(require_admin),
) -> dict:
    """Delete all events belonging to a specific YYYY-MM month in one go."""
    _validate_month(month)
    result = events_repo.delete_events_by_month(month=month, basis=basis)
    return {
        "month": month,
        "basis": basis,
        "deleted_events": result["deleted_events"],
        "deleted_banners": result["deleted_banners"],
    }


@router.patch("/events/{event_id}", response_model=EventResponse)
def admin_update_event(
    event_id: str,
    body: EventUpdate,
    _admin: dict = Depends(require_admin),
) -> dict:
    """Admin full update of any event in Firestore."""
    ev = events_repo.get_event(event_id)
    if not ev:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
    raw_updates = body.model_dump(mode="json", exclude_unset=True)
    nullable_fields = {"cover_image_url", "cover_image_file_id", "registration_url"}
    updates = {
        k: v
        for k, v in raw_updates.items()
        if v is not None or k in nullable_fields
    }
    if body.start_at:
        updates["start_at"] = body.start_at.isoformat()
    if body.end_at:
        updates["end_at"] = body.end_at.isoformat()

    eff_start = events_repo._parse_iso(updates.get("start_at") or ev.get("start_at"))
    eff_end = events_repo._parse_iso(updates.get("end_at") or ev.get("end_at"))
    if eff_start and eff_end and eff_end <= eff_start:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "INVALID_SCHEDULE",
                "message": "Event end time must be strictly after the start time.",
            },
        )

    # Clean up old ImageKit banner if admin replaced or cleared cover_image_url
    old_file_id = ev.get("cover_image_file_id")
    old_url = ev.get("cover_image_url")
    if (
        "cover_image_url" in updates
        and updates.get("cover_image_url") != old_url
        and (old_file_id or old_url)
    ):
        delete_imagekit_file(file_id=old_file_id, image_url=old_url)
        if not updates.get("cover_image_url"):
            updates["cover_image_file_id"] = None

    if "status" in updates:
        if updates["status"] == "cancelled" and ev.get("status") != "cancelled":
            updates["cancelled_at"] = events_repo._now_iso()
        elif updates["status"] != "cancelled":
            updates["cancelled_at"] = None

    if body.location:
        updates["location"] = {"lat": body.location.lat, "lng": body.location.lng}

    updated = events_repo.update_event(event_id, updates)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "UPDATE_FAILED", "message": "Failed to update event."},
        )
    return updated


@router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_event(
    event_id: str,
    _admin: dict = Depends(require_admin),
) -> None:
    """Delete a single event and its banner/subcollections directly from Firestore."""
    ok = events_repo.delete_event(event_id, cleanup_banner=True)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Event not found."},
        )
