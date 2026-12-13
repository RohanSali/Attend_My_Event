import logging
import os
import re
from datetime import datetime, timezone
from typing import Any, Dict, Optional
from urllib.parse import urlparse
from uuid import uuid4
import httpx
from fastapi import HTTPException, status
from ..core.config import MAX_BANNER_BYTES, MAX_BANNER_SIZE_MB

logger = logging.getLogger(__name__)

ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
SAFE_FILE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,128}$")

IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload"
IMAGEKIT_FILES_LIST_URL = "https://api.imagekit.io/v1/files"
IMAGEKIT_FILE_DETAIL_URL_TPL = "https://api.imagekit.io/v1/files/{file_id}/details"
IMAGEKIT_DELETE_URL_TPL = "https://api.imagekit.io/v1/files/{file_id}"


def _detect_image_mime(data: bytes) -> Optional[str]:
    """Verify actual binary magic bytes to prevent MIME-spoofing uploads."""
    if len(data) < 12:
        return None
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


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

    if not file_bytes or len(file_bytes) > MAX_BANNER_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "IMAGE_TOO_LARGE",
                "message": f"Banner image must be non-empty and smaller than {MAX_BANNER_SIZE_MB} MB.",
            },
        )

    detected_mime = _detect_image_mime(file_bytes)
    if not detected_mime or detected_mime not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_IMAGE_TYPE",
                "message": "Only valid JPEG, PNG, WEBP, and GIF banner images are allowed.",
            },
        )

    if content_type in ALLOWED_MIME_TYPES and content_type != detected_mime:
        # Use detected magic-byte MIME for extension safety
        content_type = detected_mime
    else:
        content_type = detected_mime

    ext = ALLOWED_MIME_TYPES[content_type]
    safe_name = _sanitize_filename(filename, ext)
    folder = _get_imagekit_folder("events/banners")
    month_tag = datetime.now(timezone.utc).strftime("%Y-%m")
    tags = ["AttendMyEvent", "event-banner", f"month-{month_tag}", f"uid-{host_uid}"]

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


def _resolve_file_id_from_url(image_url: Optional[str], private_key: str) -> Optional[str]:
    """If file_id wasn't stored, look up the ImageKit fileId by filename from an ik.imagekit.io URL."""
    if not image_url or "imagekit.io" not in image_url:
        return None
    try:
        parsed = urlparse(image_url)
        filename = parsed.path.rstrip("/").split("/")[-1]
        if not filename:
            return None
        safe_filename = re.sub(r'["\\]', "", filename)
        with httpx.Client(timeout=10.0) as http_client:
            res = http_client.get(
                IMAGEKIT_FILES_LIST_URL,
                params={"searchQuery": f'name="{safe_filename}"', "limit": 5},
                auth=(private_key, ""),
            )
            res.raise_for_status()
            items = res.json()
            if isinstance(items, list):
                for item in items:
                    if item.get("url") == image_url or item.get("name") == filename:
                        fid = item.get("fileId")
                        if fid and SAFE_FILE_ID_RE.match(str(fid)):
                            return str(fid)
    except Exception as exc:
        logger.warning("Failed to resolve ImageKit file_id from URL %s: %s", image_url, exc)
    return None


def delete_owned_imagekit_file(
    file_id: str,
    uid: str,
    is_admin: bool = False,
) -> bool:
    """
    Validate file_id format and verify the caller owns the uploaded banner (via uid tag)
    before deleting from ImageKit - preventing IDOR deletion of other hosts' banners.
    """
    cleaned_id = (file_id or "").strip()
    if not SAFE_FILE_ID_RE.match(cleaned_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_FILE_ID", "message": "Invalid banner file identifier."},
        )

    private_key = os.getenv("IMAGEKIT_PRIVATE_KEY", "").strip()
    if not private_key:
        return False

    if not is_admin:
        try:
            with httpx.Client(timeout=10.0) as http_client:
                res = http_client.get(
                    IMAGEKIT_FILE_DETAIL_URL_TPL.format(file_id=cleaned_id),
                    auth=(private_key, ""),
                )
                if res.status_code == 404:
                    return True
                res.raise_for_status()
                details = res.json() or {}
                tags = details.get("tags") or []
                expected_tags = {f"uid-{uid}", f"host-{uid[:12]}"}
                if not any(t in expected_tags for t in tags):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail={
                            "code": "FORBIDDEN",
                            "message": "You do not have permission to delete this banner image.",
                        },
                    )
        except HTTPException:
            raise
        except Exception as exc:
            logger.warning("Could not verify ImageKit file ownership for %s: %s", cleaned_id, exc)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail={
                    "code": "IMAGEKIT_VERIFY_FAILED",
                    "message": "Unable to verify banner ownership right now.",
                },
            ) from exc

    return delete_imagekit_file(file_id=cleaned_id)


def delete_imagekit_file(
    file_id: Optional[str] = None,
    image_url: Optional[str] = None,
) -> bool:
    """
    Internal server-side deletion of an ImageKit banner by file_id (with URL lookup fallback).
    Returns True if deleted or already absent on ImageKit.
    """
    private_key = os.getenv("IMAGEKIT_PRIVATE_KEY", "").strip()
    if not private_key:
        return False

    raw_id = (file_id or "").strip()
    if raw_id and not SAFE_FILE_ID_RE.match(raw_id):
        logger.warning("Rejected unsafe ImageKit file_id: %r", raw_id)
        return False

    target_id = raw_id or _resolve_file_id_from_url(image_url, private_key)
    if not target_id or not SAFE_FILE_ID_RE.match(target_id):
        return False

    try:
        from imagekitio import ImageKit

        client = ImageKit(private_key=private_key)
        if hasattr(client, "files") and hasattr(client.files, "delete"):
            client.files.delete(target_id)
            return True
    except Exception:
        pass

    try:
        with httpx.Client(timeout=12.0) as http_client:
            res = http_client.delete(
                IMAGEKIT_DELETE_URL_TPL.format(file_id=target_id),
                auth=(private_key, ""),
            )
            if res.status_code in (200, 204, 404):
                return True
            logger.warning(
                "ImageKit delete returned HTTP %s for file_id=%s",
                res.status_code,
                target_id,
            )
            return False
    except Exception as exc:
        logger.warning("ImageKit delete failed for file_id=%s: %s", target_id, exc)
        return False
