import os
import re
from datetime import datetime, timezone
from typing import Any, Dict, Optional
from uuid import uuid4
import httpx
from fastapi import HTTPException, status
from ..core.config import MAX_BANNER_BYTES, MAX_BANNER_SIZE_MB

ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload"
IMAGEKIT_DELETE_URL_TPL = "https://api.imagekit.io/v1/files/{file_id}"


def _sanitize_filename(name: str, fallback_ext: str) -> str:
    base = re.sub(r"[^a-zA-Z0-9._-]", "_", (name or "banner").strip())
    if "." not in base:
        base = f"{base}{fallback_ext}"
    return f"evt_{uuid4().hex[:10]}_{base[:60]}"


def is_imagekit_configured() -> bool:
    return bool(os.getenv("IMAGEKIT_PRIVATE_KEY", "").strip())


def _get_imagekit_folder(subfolder: str = "events/banners") -> str:
    now = datetime.now(timezone.utc)
    root = os.getenv("IMAGEKIT_ROOT_FOLDER", "/AttendMyEvent").strip().rstrip("/")
    if not root.startswith("/"):
        root = f"/{root}"
    return f"{root}/{subfolder}/{now.strftime('%Y')}/{now.strftime('%m')}"


def upload_event_banner(
    file_bytes: bytes,
    filename: str,
    content_type: str,
    host_uid: str,
) -> Dict[str, Any]:
    """
    Upload event banner image to ImageKit inside structured folder:
    /AttendMyEvent/events/banners/{YYYY}/{MM}/
    """
    private_key = os.getenv("IMAGEKIT_PRIVATE_KEY", "").strip()
    if not private_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "IMAGEKIT_NOT_CONFIGURED",
                "message": "ImageKit storage is not configured on the server. Add IMAGEKIT_PRIVATE_KEY to backend/.env.",
            },
        )

    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_IMAGE_TYPE",
                "message": "Only JPEG, PNG, WEBP, and GIF banner images are allowed.",
            },
        )

    if not file_bytes or len(file_bytes) > MAX_BANNER_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "IMAGE_TOO_LARGE",
                "message": f"Banner image must be smaller than {MAX_BANNER_SIZE_MB} MB.",
            },
        )

    ext = ALLOWED_MIME_TYPES[content_type]
    safe_name = _sanitize_filename(filename, ext)
    folder = _get_imagekit_folder("events/banners")
    month_tag = datetime.now(timezone.utc).strftime("%Y-%m")
    tags = ["AttendMyEvent", "event-banner", f"month-{month_tag}", f"host-{host_uid[:12]}"]

    try:
        from imagekitio import ImageKit

        client = ImageKit(private_key=private_key)
        if hasattr(client, "files") and hasattr(client.files, "upload"):
            resp = client.files.upload(
                file=file_bytes,
                file_name=safe_name,
                folder=folder,
                tags=tags,
                use_unique_file_name=True,
                is_private_file=False,
            )
            return {
                "url": resp.url,
                "file_id": resp.file_id,
                "file_path": getattr(resp, "file_path", f"{folder}/{safe_name}"),
                "thumbnail_url": getattr(resp, "thumbnail_url", resp.url),
                "folder": folder,
            }
    except Exception:
        pass

    try:
        with httpx.Client(timeout=20.0) as http_client:
            res = http_client.post(
                IMAGEKIT_UPLOAD_URL,
                data={
                    "fileName": safe_name,
                    "folder": folder,
                    "tags": ",".join(tags),
                    "useUniqueFileName": "true",
                },
                files={"file": (safe_name, file_bytes, content_type)},
                auth=(private_key, ""),
            )
            res.raise_for_status()
            payload = res.json()
            return {
                "url": payload["url"],
                "file_id": payload["fileId"],
                "file_path": payload.get("filePath", f"{folder}/{safe_name}"),
                "thumbnail_url": payload.get("thumbnailUrl", payload["url"]),
                "folder": folder,
            }
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "IMAGEKIT_UPLOAD_FAILED",
                "message": f"ImageKit upload rejected ({exc.response.status_code}). Check your ImageKit credentials.",
            },
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "IMAGEKIT_UPLOAD_FAILED",
                "message": "Unable to upload image banner to ImageKit right now.",
            },
        ) from exc


def delete_imagekit_file(file_id: Optional[str]) -> bool:
    """Best-effort delete of an uploaded ImageKit banner by file_id."""
    if not file_id:
        return False
    private_key = os.getenv("IMAGEKIT_PRIVATE_KEY", "").strip()
    if not private_key:
        return False

    try:
        from imagekitio import ImageKit

        client = ImageKit(private_key=private_key)
        if hasattr(client, "files") and hasattr(client.files, "delete"):
            client.files.delete(file_id=file_id)
            return True
    except Exception:
        pass

    try:
        with httpx.Client(timeout=10.0) as http_client:
            res = http_client.delete(
                IMAGEKIT_DELETE_URL_TPL.format(file_id=file_id),
                auth=(private_key, ""),
            )
            return res.status_code in (200, 204, 404)
    except Exception:
        return False
