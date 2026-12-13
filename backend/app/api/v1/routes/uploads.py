from fastapi import APIRouter, Depends, File, UploadFile, status
from app.core.config import MAX_BANNER_BYTES
from app.core.security import get_current_uid, get_current_user, is_admin_claims
from app.services.imagekit_service import (
    delete_owned_imagekit_file,
    upload_event_banner,
)

router = APIRouter(prefix="/uploads", tags=["uploads"])


@router.post("/banner")
async def upload_banner(
    file: UploadFile = File(...),
    uid: str = Depends(get_current_uid),
) -> dict:
    """Upload an event cover banner to ImageKit under /AttendMyEvent/events/banners/{YYYY}/{MM}."""
    # Cap read at MAX_BANNER_BYTES + 1 so oversized streams cannot exhaust server memory
    file_bytes = await file.read(MAX_BANNER_BYTES + 1)
    return upload_event_banner(
        file_bytes=file_bytes,
        filename=file.filename or "banner.jpg",
        content_type=file.content_type or "application/octet-stream",
        host_uid=uid,
    )


@router.delete("/banner/{file_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_banner(
    file_id: str,
    user: dict = Depends(get_current_user),
) -> None:
    """Clean up an uploaded banner image owned by the caller (or an admin) from ImageKit."""
    delete_owned_imagekit_file(
        file_id=file_id,
        uid=user["uid"],
        is_admin=is_admin_claims(user),
    )
