import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Load backend/.env before reading settings
load_dotenv(Path(__file__).resolve().parent / ".env", override=False)

from app.api.v1.router import api_v1_router
from app.api.v1.routes.admin import router as admin_direct_router
from app.api.v1.routes.events import router as events_direct_router
from app.api.v1.routes.geocode import router as geocode_direct_router
from app.api.v1.routes.health import router as health_direct_router
from app.api.v1.routes.uploads import router as uploads_direct_router
from app.api.v1.routes.users import router as users_direct_router

app = FastAPI(
    title="AttendMyEvent API",
    version="2.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

allowed_origins_env = os.getenv(
    "CORS_ORIGIN",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
)
origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if "*" not in origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Standard versioned API routes (/api/v1/...)
app.include_router(api_v1_router)

# Direct aliases for Vite / Nginx proxy rewrites (where /api prefix is stripped)
DIRECT_ROUTERS = (
    events_direct_router,
    users_direct_router,
    health_direct_router,
    uploads_direct_router,
    geocode_direct_router,
    admin_direct_router,
)

for r in DIRECT_ROUTERS:
    app.include_router(r)
    app.include_router(r, prefix="/api")


@app.get("/")
def home() -> dict:
    return {"message": "AttendMyEvent API is running.", "version": "2.1.0"}


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}
