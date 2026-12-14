"""Central configuration for the CyberShield AI FastAPI backend."""

from __future__ import annotations

import os
from pathlib import Path

# Base paths resolved relative to the backend/ directory
BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("CYBERSHIELD_DATA_DIR", BACKEND_DIR / "data" / "cicids2017"))
MODEL_DIR = Path(os.getenv("CYBERSHIELD_MODEL_DIR", BACKEND_DIR / "models"))

MODEL_ARTIFACT_PATH = MODEL_DIR / "random_forest_ids.joblib"
MODEL_METADATA_PATH = MODEL_DIR / "model_metadata.json"

# Consistent backend port (port 8000 is reserved by the preview host control plane)
API_HOST = os.getenv("CYBERSHIELD_HOST", "0.0.0.0")
API_PORT = int(os.getenv("CYBERSHIELD_PORT", "8001"))

# Explicit CORS origins for the React frontend (local dev + Cloud Run preview origins)
DEFAULT_CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://ais-dev-6vwao6q3r4hfmov7shg2s4-656123496123.asia-northeast1.run.app",
    "https://ais-pre-6vwao6q3r4hfmov7shg2s4-656123496123.asia-northeast1.run.app",
    "https://cybershield-ai-ten-mu.vercel.app",
]

_app_url = os.getenv("APP_URL", "").strip().rstrip("/")
if _app_url and _app_url not in DEFAULT_CORS_ORIGINS:
    DEFAULT_CORS_ORIGINS.append(_app_url)

_env_origins = os.getenv("CORS_ORIGINS", "")
if _env_origins.strip():
    CORS_ORIGINS = [
        origin.strip().rstrip("/")
        for origin in _env_origins.split(",")
        if origin.strip()
    ]
else:
    CORS_ORIGINS = DEFAULT_CORS_ORIGINS

MAX_BATCH_FLOWS = 5000
MAX_CSV_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB limit for safe batch CSV uploads
