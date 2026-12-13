import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Load backend/.env before importing routes & settings
load_dotenv(Path(__file__).resolve().parent / ".env", override=False)

from app.api.v1.routes.admin import router as admin_router
from app.api.v1.routes.events import router as events_router
from app.api.v1.routes.geocode import router as geocode_router
from app.api.v1.routes.health import router as health_router
from app.api.v1.routes.uploads import router as uploads_router
from app.api.v1.routes.users import router as users_router

is_production = os.getenv("APP_ENV", "development").strip().lower() == "production"
enable_docs = os.getenv("ENABLE_API_DOCS", "false").strip().lower() in ("1", "true", "yes")
show_docs = (not is_production) or enable_docs

app = FastAPI(
    title="AttendMyEvent API",
    version="2.2.0",
    docs_url="/docs" if show_docs else None,
    redoc_url="/redoc" if show_docs else None,
    openapi_url="/openapi.json" if show_docs else None,
)

allowed_origins_env = os.getenv(
    "CORS_ORIGIN",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
)
origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]
wildcard_cors = "*" in origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if wildcard_cors else origins,
    allow_credentials=not wildcard_cors,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Canonical single-mount routers (proxied cleanly under /api by Vite in dev and Nginx in Docker/prod)
for router in (
    health_router,
    events_router,
    users_router,
    uploads_router,
    geocode_router,
    admin_router,
):
    app.include_router(router)


@app.get("/")
def home() -> dict:
    return {"message": "AttendMyEvent API is running.", "version": "2.2.0"}
