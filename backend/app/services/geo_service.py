import math
from typing import Any, Dict, List, Optional
import httpx
from ..core.config import (
    AREA_CLUSTER_DIAMETER_METERS,
    AREA_CLUSTER_RADIUS_METERS,
    MAX_EVENTS_IN_AREA_CLUSTER,
)

EARTH_RADIUS_METERS = 6_371_000.0
AREA_DIAMETER_METERS = AREA_CLUSTER_DIAMETER_METERS
AREA_RADIUS_METERS = AREA_CLUSTER_RADIUS_METERS
MAX_EVENTS_IN_20M_AREA = MAX_EVENTS_IN_AREA_CLUSTER

NOMINATIM_BASE = "https://nominatim.openstreetmap.org"
NOMINATIM_HEADERS = {
    "User-Agent": "AttendMyEvent/2.1 (https://attendmyevent.rohansali.online)",
    "Accept-Language": "en",
}


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate great-circle distance between two lat/lng points in meters."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return EARTH_RADIUS_METERS * c


def count_events_within_20m_circle(
    lat: float,
    lng: float,
    active_events: List[Dict[str, Any]],
    exclude_event_id: Optional[str] = None,
) -> int:
    """
    Count active events inside a configured diameter circle (default 20m diameter / 10m radius)
    centered at (lat, lng), and ensure no nearby event's cluster exceeds the cap.
    """
    pts: List[tuple[float, float]] = []
    for ev in active_events:
        if exclude_event_id and ev.get("id") == exclude_event_id:
            continue
        loc = ev.get("location") or {}
        ev_lat = loc.get("lat")
        ev_lng = loc.get("lng")
        if ev_lat is None or ev_lng is None:
            continue
        pts.append((float(ev_lat), float(ev_lng)))

    direct_count = sum(
        1 for p_lat, p_lng in pts if haversine_meters(lat, lng, p_lat, p_lng) <= AREA_RADIUS_METERS
    )

    max_neighbor_cluster = direct_count
    for p_lat, p_lng in pts:
        if haversine_meters(lat, lng, p_lat, p_lng) <= AREA_RADIUS_METERS:
            cluster_size = sum(
                1
                for o_lat, o_lng in pts
                if haversine_meters(p_lat, p_lng, o_lat, o_lng) <= AREA_RADIUS_METERS
            )
            if cluster_size > max_neighbor_cluster:
                max_neighbor_cluster = cluster_size

    return max_neighbor_cluster


async def search_locations(
    query: str,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    limit: int = 6,
) -> List[Dict[str, Any]]:
    """Query OpenStreetMap Nominatim for location autocomplete suggestions."""
    cleaned = query.strip()
    if len(cleaned) < 2:
        return []

    params: Dict[str, Any] = {
        "q": cleaned,
        "format": "jsonv2",
        "addressdetails": 1,
        "limit": max(1, min(limit, 10)),
    }

    if lat is not None and lng is not None:
        delta = 0.45
        params["viewbox"] = f"{lng - delta},{lat + delta},{lng + delta},{lat - delta}"
        params["bounded"] = 0

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(
                f"{NOMINATIM_BASE}/search",
                params=params,
                headers=NOMINATIM_HEADERS,
            )
            resp.raise_for_status()
            raw_items = resp.json()
    except Exception:
        return []

    results: List[Dict[str, Any]] = []
    for item in raw_items:
        try:
            item_lat = float(item["lat"])
            item_lng = float(item["lon"])
        except (KeyError, ValueError, TypeError):
            continue

        display_name = item.get("display_name", "")
        short_name = item.get("name") or (
            display_name.split(",")[0].strip() if display_name else cleaned
        )
        address_parts = display_name.split(",")[1:] if "," in display_name else []
        subtitle = ", ".join(p.strip() for p in address_parts[:4] if p.strip())

        results.append(
            {
                "place_id": str(item.get("place_id", f"{item_lat},{item_lng}")),
                "name": short_name,
                "display_name": display_name,
                "address": subtitle or display_name,
                "lat": item_lat,
                "lng": item_lng,
                "type": item.get("type", "place"),
            }
        )
    return results


async def reverse_geocode(lat: float, lng: float) -> Optional[Dict[str, Any]]:
    """Reverse geocode lat/lng to human-readable place name & address."""
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(
                f"{NOMINATIM_BASE}/reverse",
                params={"lat": lat, "lon": lng, "format": "jsonv2", "addressdetails": 1},
                headers=NOMINATIM_HEADERS,
            )
            resp.raise_for_status()
            item = resp.json()
    except Exception:
        return None

    display_name = item.get("display_name", "")
    if not display_name:
        return None
    addr = item.get("address") or {}
    short_name = (
        item.get("name")
        or addr.get("suburb")
        or addr.get("neighbourhood")
        or addr.get("road")
        or display_name.split(",")[0].strip()
    )
    return {
        "name": short_name,
        "display_name": display_name,
        "address": display_name,
        "lat": lat,
        "lng": lng,
    }
