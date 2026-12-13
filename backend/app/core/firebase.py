import os
from pathlib import Path
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import auth, credentials, firestore

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_DIR.parent

# Load backend/.env if present (without overriding already-set container env vars)
load_dotenv(BACKEND_DIR / ".env", override=False)


def _resolve_credentials_path() -> Path | None:
    raw = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if raw:
        candidate = Path(raw).expanduser()
        if candidate.is_absolute() and candidate.exists():
            return candidate
        # Try relative to cwd, backend dir, and repo root
        for base in (Path.cwd(), BACKEND_DIR, REPO_ROOT):
            resolved = (base / candidate).resolve()
            if resolved.exists():
                return resolved
        # Also try just the filename inside backend/
        by_name = (BACKEND_DIR / candidate.name).resolve()
        if by_name.exists():
            return by_name
        raise FileNotFoundError(
            f"Firebase credentials file not found for GOOGLE_APPLICATION_CREDENTIALS='{raw}'."
        )

    default_path = (BACKEND_DIR / "service-account.json").resolve()
    if default_path.exists():
        return default_path
    return None


if not firebase_admin._apps:
    creds_path = _resolve_credentials_path()
    if creds_path is not None:
        cred = credentials.Certificate(str(creds_path))
        firebase_admin.initialize_app(cred)
    else:
        # Fallback to Application Default Credentials (e.g., Cloud Run / GCP)
        firebase_admin.initialize_app()

db: firestore.firestore.Client = firestore.client()
firebase_auth = auth
