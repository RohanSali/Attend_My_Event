from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set
from firebase_admin import firestore as fb_firestore
from google.cloud.firestore_v1 import FieldFilter
from ..core.config import (
    AREA_CLUSTER_DIAMETER_METERS,
    ENDED_EVENT_GRACE_HOURS,
    MAX_EVENTS_IN_AREA_CLUSTER,
)
from ..core.firebase import db
from ..services.geo_service import (
    count_events_within_20m_circle,
    haversine_meters,
)
from ..services.imagekit_service import delete_imagekit_file

EVENTS_COLLECTION = "events"
INTERESTS_SUBCOLLECTION = "interests"
VIEWS_SUBCOLLECTION = "views"
SHARES_SUBCOLLECTION = "shares"
ALL_EVENT_SUBCOLLECTIONS = (
    INTERESTS_SUBCOLLECTION,
    VIEWS_SUBCOLLECTION,
    SHARES_SUBCOLLECTION,
)


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _now_iso() -> str:
    return _now_utc().isoformat()


def _parse_iso(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        normalized = str(value).replace("Z", "+00:00")
        dt = datetime.fromisoformat(normalized)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _extract_month(iso_str: Optional[str]) -> str:
    dt = _parse_iso(iso_str)
    if dt:
        return dt.astimezone(timezone.utc).strftime("%Y-%m")
    if iso_str and len(str(iso_str)) >= 7:
        return str(iso_str)[:7]
    return _now_utc().strftime("%Y-%m")


def is_expired_after_grace(event: Dict[str, Any], now: Optional[datetime] = None) -> bool:
    """Return True if the event ended more than ENDED_EVENT_GRACE_HOURS (default 3h) ago."""
    ref_now = now or _now_utc()
    end_dt = _parse_iso(event.get("end_at"))
    if not end_dt:
        return False
    return ref_now > (end_dt + timedelta(hours=ENDED_EVENT_GRACE_HOURS))


def _doc_to_dict(doc) -> Dict[str, Any]:
    data = doc.to_dict() or {}
    data["id"] = doc.id
    for key, value in list(data.items()):
        if hasattr(value, "isoformat"):
            data[key] = value.isoformat()
    data.setdefault("views_count", 0)
    data.setdefault("shares_count", 0)
    data.setdefault("interested_count", 0)
    data.setdefault("is_interested", False)
    data.setdefault("host_tier", "free")
    data.setdefault("start_month", _extract_month(data.get("start_at")))
    data.setdefault("created_month", _extract_month(data.get("created_at")))
    return data


def _get_user_interested_event_ids(uid: Optional[str], event_ids: List[str]) -> Set[str]:
    if not uid or not event_ids:
        return set()
    interested: Set[str] = set()
    refs = [
        db.collection(EVENTS_COLLECTION)
        .document(eid)
        .collection(INTERESTS_SUBCOLLECTION)
        .document(uid)
        for eid in event_ids
    ]
    for i in range(0, len(refs), 100):
        chunk = refs[i : i + 100]
        for snap in db.get_all(chunk):
            if snap.exists:
                event_doc_ref = snap.reference.parent.parent
                if event_doc_ref is not None:
                    interested.add(event_doc_ref.id)
    return interested


def get_active_events_snapshot() -> List[Dict[str, Any]]:
    """Return all currently active (published, non-cancelled, non-expired) events."""
    now = _now_utc()
    cutoff_iso = (now - timedelta(hours=ENDED_EVENT_GRACE_HOURS)).isoformat()
    query = db.collection(EVENTS_COLLECTION).where(
        filter=FieldFilter("end_at", ">=", cutoff_iso)
    )
    active: List[Dict[str, Any]] = []
    for doc in query.stream():
        ev = _doc_to_dict(doc)
        if ev.get("status") in ("cancelled", "draft"):
            continue
        if is_expired_after_grace(ev, now):
            continue
        active.append(ev)
    return active


def check_20m_area_density(
    lat: float,
    lng: float,
    exclude_event_id: Optional[str] = None,
) -> Dict[str, Any]:
    active_events = get_active_events_snapshot()
    count = count_events_within_20m_circle(
        lat=lat,
        lng=lng,
        active_events=active_events,
        exclude_event_id=exclude_event_id,
    )
    return {
        "lat": lat,
        "lng": lng,
        "diameter_meters": AREA_CLUSTER_DIAMETER_METERS,
        "active_count": count,
        "max_allowed": MAX_EVENTS_IN_AREA_CLUSTER,
        "can_host": count < MAX_EVENTS_IN_AREA_CLUSTER,
    }


def create_event(
    host_uid: str,
    host_name: str,
    host_tier: str,
    payload: dict,
) -> Dict[str, Any]:
    now = _now_iso()
    doc_ref = db.collection(EVENTS_COLLECTION).document()
    start_month = _extract_month(payload.get("start_at"))
    created_month = _extract_month(now)
    data = {
        **payload,
        "host_uid": host_uid,
        "host_name": host_name or "Event Host",
        "host_tier": host_tier or "free",
        "status": payload.get("status") or "published",
        "start_month": start_month,
        "created_month": created_month,
        "views_count": 0,
        "shares_count": 0,
        "interested_count": 0,
        "created_at": now,
        "updated_at": now,
        "published_at": now if payload.get("status") != "draft" else None,
        "cancelled_at": None,
    }
    doc_ref.set(data)
    return {"id": doc_ref.id, "is_interested": False, **data}


def get_event(event_id: str, viewer_uid: Optional[str] = None) -> Optional[Dict[str, Any]]:
    doc = db.collection(EVENTS_COLLECTION).document(event_id).get()
    if not doc.exists:
        return None
    ev = _doc_to_dict(doc)
    if viewer_uid:
        interest_snap = (
            db.collection(EVENTS_COLLECTION)
            .document(event_id)
            .collection(INTERESTS_SUBCOLLECTION)
            .document(viewer_uid)
            .get()
        )
        ev["is_interested"] = interest_snap.exists
    return ev


def update_event(event_id: str, updates: dict) -> Optional[Dict[str, Any]]:
    ref = db.collection(EVENTS_COLLECTION).document(event_id)
    doc = ref.get()
    if not doc.exists:
        return None
    clean_updates = dict(updates)
    if "start_at" in clean_updates and clean_updates["start_at"]:
        clean_updates["start_month"] = _extract_month(clean_updates["start_at"])
    clean_updates["updated_at"] = _now_iso()
    ref.update(clean_updates)
    return _doc_to_dict(ref.get())


def cancel_event(event_id: str) -> Optional[Dict[str, Any]]:
    now = _now_iso()
    ref = db.collection(EVENTS_COLLECTION).document(event_id)
    doc = ref.get()
    if not doc.exists:
        return None
    ref.update({"status": "cancelled", "cancelled_at": now, "updated_at": now})
    return _doc_to_dict(ref.get())


def _delete_event_subcollections(event_ref) -> None:
    for sub_name in ALL_EVENT_SUBCOLLECTIONS:
        sub_docs = list(event_ref.collection(sub_name).stream())
        if not sub_docs:
            continue
        batch = db.batch()
        ops = 0
        for sdoc in sub_docs:
            batch.delete(sdoc.reference)
            ops += 1
            if ops >= 450:
                batch.commit()
                batch = db.batch()
                ops = 0
        if ops > 0:
            batch.commit()


def delete_event(event_id: str, cleanup_banner: bool = True) -> bool:
    ref = db.collection(EVENTS_COLLECTION).document(event_id)
    doc = ref.get()
    if not doc.exists:
        return False
    data = doc.to_dict() or {}
    if cleanup_banner and (data.get("cover_image_file_id") or data.get("cover_image_url")):
        delete_imagekit_file(
            file_id=data.get("cover_image_file_id"),
            image_url=data.get("cover_image_url"),
        )
    _delete_event_subcollections(ref)
    ref.delete()
    return True


def list_public_events(
    category: Optional[str] = None,
    limit: int = 200,
    center_lat: Optional[float] = None,
    center_lng: Optional[float] = None,
    max_radius_meters: Optional[float] = None,
    viewer_uid: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """
    List published public events excluding events ended more than ENDED_EVENT_GRACE_HOURS ago.
    Enforces subscription radius for other hosts' events, while ALWAYS allowing a user to
    see their own hosted events even on the Free tier.
    """
    now = _now_utc()
    cutoff_iso = (now - timedelta(hours=ENDED_EVENT_GRACE_HOURS)).isoformat()
    # Single-field range query skips expired historical events without composite index
    docs = (
        db.collection(EVENTS_COLLECTION)
        .where(filter=FieldFilter("end_at", ">=", cutoff_iso))
        .stream()
    )
    events: List[Dict[str, Any]] = []

    for doc in docs:
        ev = _doc_to_dict(doc)
        is_own_event = bool(viewer_uid and ev.get("host_uid") == viewer_uid)

        if not is_own_event and ev.get("visibility") == "private":
            continue
        if ev.get("status") == "draft":
            continue
        if is_expired_after_grace(ev, now):
            continue
        if category and category != "All categories" and ev.get("category") != category:
            continue

        # Always show the user's own hosted events regardless of Free/Pro radius cap
        if (
            not is_own_event
            and center_lat is not None
            and center_lng is not None
            and max_radius_meters is not None
        ):
            loc = ev.get("location") or {}
            ev_lat = loc.get("lat")
            ev_lng = loc.get("lng")
            if ev_lat is None or ev_lng is None:
                continue
            dist = haversine_meters(center_lat, center_lng, float(ev_lat), float(ev_lng))
            if dist > max_radius_meters:
                continue

        events.append(ev)

    events.sort(key=lambda x: x.get("start_at", ""))
    events = events[:limit]

    if viewer_uid and events:
        interested_ids = _get_user_interested_event_ids(
            viewer_uid, [e["id"] for e in events]
        )
        for ev in events:
            ev["is_interested"] = ev["id"] in interested_ids

    return events


def list_host_events(host_uid: str) -> List[Dict[str, Any]]:
    query = db.collection(EVENTS_COLLECTION).where(
        filter=FieldFilter("host_uid", "==", host_uid)
    )
    events = [_doc_to_dict(d) for d in query.stream()]
    events.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return events


def _is_inaccessible_to_viewer(ev_data: Dict[str, Any], uid: Optional[str]) -> bool:
    if ev_data.get("visibility") == "private" or ev_data.get("status") == "draft":
        return not uid or ev_data.get("host_uid") != uid
    return False


def record_unique_view(event_id: str, uid: Optional[str]) -> Optional[Dict[str, Any]]:
    """
    Increment views_count strictly once per unique authenticated user (events/{id}/views/{uid}).
    If viewer is not authenticated, returns current views_count without incrementing.
    """
    event_ref = db.collection(EVENTS_COLLECTION).document(event_id)
    if not uid:
        snap = event_ref.get()
        if not snap.exists:
            return None
        ev_data = snap.to_dict() or {}
        if _is_inaccessible_to_viewer(ev_data, None):
            return {"forbidden": True}
        return {
            "views_count": int(ev_data.get("views_count", 0)),
            "counted": False,
        }

    view_ref = event_ref.collection(VIEWS_SUBCOLLECTION).document(uid)
    transaction = db.transaction()

    @fb_firestore.transactional
    def _txn(txn):
        ev_snap = event_ref.get(transaction=txn)
        if not ev_snap.exists:
            return None
        ev_data = ev_snap.to_dict() or {}
        if _is_inaccessible_to_viewer(ev_data, uid):
            return {"forbidden": True}
        current_count = int(ev_data.get("views_count", 0))
        v_snap = view_ref.get(transaction=txn)
        if v_snap.exists:
            return {"views_count": current_count, "counted": False}
        txn.set(view_ref, {"uid": uid, "created_at": _now_iso()})
        new_count = current_count + 1
        txn.update(event_ref, {"views_count": new_count})
        return {"views_count": new_count, "counted": True}

    return _txn(transaction)


def record_unique_share(event_id: str, uid: Optional[str]) -> Optional[Dict[str, Any]]:
    """
    Increment shares_count strictly once per unique authenticated user (events/{id}/shares/{uid}).
    If sharer is not authenticated, returns current shares_count without incrementing.
    """
    event_ref = db.collection(EVENTS_COLLECTION).document(event_id)
    if not uid:
        snap = event_ref.get()
        if not snap.exists:
            return None
        ev_data = snap.to_dict() or {}
        if _is_inaccessible_to_viewer(ev_data, None):
            return {"forbidden": True}
        return {
            "shares_count": int(ev_data.get("shares_count", 0)),
            "counted": False,
        }

    share_ref = event_ref.collection(SHARES_SUBCOLLECTION).document(uid)
    transaction = db.transaction()

    @fb_firestore.transactional
    def _txn(txn):
        ev_snap = event_ref.get(transaction=txn)
        if not ev_snap.exists:
            return None
        ev_data = ev_snap.to_dict() or {}
        if _is_inaccessible_to_viewer(ev_data, uid):
            return {"forbidden": True}
        current_count = int(ev_data.get("shares_count", 0))
        s_snap = share_ref.get(transaction=txn)
        if s_snap.exists:
            return {"shares_count": current_count, "counted": False}
        txn.set(share_ref, {"uid": uid, "created_at": _now_iso()})
        new_count = current_count + 1
        txn.update(event_ref, {"shares_count": new_count})
        return {"shares_count": new_count, "counted": True}

    return _txn(transaction)


def toggle_interested(
    event_id: str,
    uid: str,
    display_name: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Transactional 0/1 interested toggle per unique authenticated user."""
    event_ref = db.collection(EVENTS_COLLECTION).document(event_id)
    interest_ref = event_ref.collection(INTERESTS_SUBCOLLECTION).document(uid)
    transaction = db.transaction()

    @fb_firestore.transactional
    def _txn(txn):
        ev_snap = event_ref.get(transaction=txn)
        if not ev_snap.exists:
            return None
        ev_data = ev_snap.to_dict() or {}
        if _is_inaccessible_to_viewer(ev_data, uid):
            return {"forbidden": True}
        if ev_data.get("status") == "cancelled":
            return {"cancelled": True}
        current_count = int(ev_data.get("interested_count", 0))
        int_snap = interest_ref.get(transaction=txn)
        if int_snap.exists:
            txn.delete(interest_ref)
            new_count = max(0, current_count - 1)
            txn.update(event_ref, {"interested_count": new_count})
            return {"is_interested": False, "interested_count": new_count}
        else:
            txn.set(
                interest_ref,
                {
                    "uid": uid,
                    "display_name": display_name or "Attendee",
                    "created_at": _now_iso(),
                },
            )
            new_count = current_count + 1
            txn.update(event_ref, {"interested_count": new_count})
            return {"is_interested": True, "interested_count": new_count}

    return _txn(transaction)


# --- Admin Repository Helpers ---


def list_all_events_admin(
    search: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    month: Optional[str] = None,
    basis: str = "start_at",
) -> List[Dict[str, Any]]:
    events = [_doc_to_dict(d) for d in db.collection(EVENTS_COLLECTION).stream()]
    q = (search or "").strip().lower()
    month_field = "start_month" if basis == "start_at" else "created_month"

    filtered: List[Dict[str, Any]] = []
    for ev in events:
        if category and category != "All categories" and ev.get("category") != category:
            continue
        if status_filter and status_filter != "all" and ev.get("status") != status_filter:
            continue
        if month and month != "all":
            ev_month = ev.get(month_field) or _extract_month(ev.get(basis))
            if ev_month != month:
                continue
        if q:
            haystack = " ".join(
                str(ev.get(k, "") or "")
                for k in ("id", "title", "venue_name", "address_text", "host_name", "category")
            ).lower()
            if q not in haystack:
                continue
        filtered.append(ev)

    filtered.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return filtered


def get_admin_stats() -> Dict[str, Any]:
    now = _now_utc()
    all_events = [_doc_to_dict(d) for d in db.collection(EVENTS_COLLECTION).stream()]

    live_count = 0
    upcoming_count = 0
    ended_count = 0
    cancelled_count = 0
    total_views = 0
    total_shares = 0
    total_interested = 0
    by_start_month: Dict[str, int] = {}
    by_created_month: Dict[str, int] = {}

    for ev in all_events:
        total_views += int(ev.get("views_count", 0))
        total_shares += int(ev.get("shares_count", 0))
        total_interested += int(ev.get("interested_count", 0))

        sm = ev.get("start_month") or _extract_month(ev.get("start_at"))
        cm = ev.get("created_month") or _extract_month(ev.get("created_at"))
        by_start_month[sm] = by_start_month.get(sm, 0) + 1
        by_created_month[cm] = by_created_month.get(cm, 0) + 1

        st = ev.get("status")
        if st == "cancelled":
            cancelled_count += 1
            continue
        start_dt = _parse_iso(ev.get("start_at"))
        end_dt = _parse_iso(ev.get("end_at"))
        if end_dt and now >= end_dt:
            ended_count += 1
        elif start_dt and end_dt and start_dt <= now < end_dt:
            live_count += 1
        else:
            upcoming_count += 1

    return {
        "total_events": len(all_events),
        "live_events": live_count,
        "upcoming_events": upcoming_count,
        "ended_events": ended_count,
        "cancelled_events": cancelled_count,
        "total_views": total_views,
        "total_shares": total_shares,
        "total_interested": total_interested,
        "months_by_start": dict(sorted(by_start_month.items(), reverse=True)),
        "months_by_created": dict(sorted(by_created_month.items(), reverse=True)),
    }


def delete_events_by_month(month: str, basis: str = "start_at") -> Dict[str, int]:
    """Delete all events matching YYYY-MM in one go (including banners & subcollections)."""
    matches = list_all_events_admin(month=month, basis=basis)
    deleted_events = 0
    deleted_banners = 0

    for ev in matches:
        event_id = ev["id"]
        file_id = ev.get("cover_image_file_id")
        image_url = ev.get("cover_image_url")
        if (file_id or image_url) and delete_imagekit_file(
            file_id=file_id, image_url=image_url
        ):
            deleted_banners += 1
        ref = db.collection(EVENTS_COLLECTION).document(event_id)
        _delete_event_subcollections(ref)
        ref.delete()
        deleted_events += 1

    return {
        "deleted_events": deleted_events,
        "deleted_banners": deleted_banners,
    }
