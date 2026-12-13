from typing import Optional
from fastapi import APIRouter, Query
from app.services.geo_service import reverse_geocode, search_locations

router = APIRouter(prefix="/geocode", tags=["geocode"])


@router.get("/search")
async def geocode_search(
    q: str = Query(..., min_length=2, max_length=200),
    lat: Optional[float] = Query(default=None, ge=-90, le=90),
    lng: Optional[float] = Query(default=None, ge=-180, le=180),
    limit: int = Query(default=6, ge=1, le=10),
) -> list:
    """Return matching location suggestions for manual address/venue search."""
    return await search_locations(query=q, lat=lat, lng=lng, limit=limit)


@router.get("/reverse")
async def geocode_reverse(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
) -> dict:
    """Resolve map coordinates to a readable venue/address label."""
    result = await reverse_geocode(lat=lat, lng=lng)
    return result or {"name": "", "display_name": "", "address": "", "lat": lat, "lng": lng}
