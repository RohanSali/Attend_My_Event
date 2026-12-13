from fastapi import APIRouter, Depends, File, UploadFile
from app.core.config import MAX_BANNER_SIZE_MB
from app.core.security import get_current_uid
from app.services.imagekit_service import (
    is_imagekit_configured,
    upload_event_banner,
)

router = APIRouter(prefix="/uploads", tags=["uploads"])


@router.get("/status")
def upload_status() -> dict:
    return {
        "provider": "imagekit",
        "configured": is_imagekit_configured(),
        "folder_structure": "/AttendMyEvent/events/banners/{YYYY}/{MM}",
        "max_size_mb": MAX_BANNER_SIZE_MB,
    }


@router.post("/banner")
async def upload_banner(
    file: UploadFile = File(...),
    uid: str = Depends(get_current_uid),
) -> dict:
    """Upload an event cover banner to ImageKit under /AttendMyEvent/events/banners/{YYYY}/{MM}."""
    file_bytes = await file.read()
    return upload_event_banner(
        file_bytes=file_bytes,
        filename=file.filename or "banner.jpg",
        content_type=file.content_type or "application/octet-stream",
        host_uid=uid,
    )
