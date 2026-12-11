"""CyberShield AI FastAPI application entry point (Module 2)."""

from __future__ import annotations

import csv
import io
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, File, HTTPException, Request, UploadFile, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import CORS_ORIGINS, MAX_BATCH_FLOWS, MAX_CSV_UPLOAD_BYTES
from app.ml_service import ModelService
from app.schemas import (
    BatchFlowItem,
    BatchPredictionItem,
    BatchPredictionResponse,
    BatchPredictionSummary,
    BatchPredictRequest,
    FlowPredictRequest,
    HealthResponse,
    ProtocolLiteral,
    RiskCategoryLiteral,
    SinglePredictionResponse,
)

model_service = ModelService()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Load the serialized scikit-learn joblib model once on server startup."""
    model_service.load()
    yield


app = FastAPI(
    title="CyberShield AI Backend",
    description=(
        "FastAPI + scikit-learn Random Forest intrusion detection REST API "
        "for CyberShield AI (Module 2)."
    ),
    version="2.0.0",
    lifespan=lifespan,
)

# Explicit CORS configuration for the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept", "Authorization"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Returns structured, beginner-friendly validation error details."""
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Input validation failed. Check network flow field types and ranges.",
            "errors": [
                {
                    "field": ".".join(str(loc) for loc in err.get("loc", [])),
                    "message": err.get("msg", "Invalid value"),
                }
                for err in exc.errors()
            ],
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
    """Prevents leaking internal stack traces on unexpected server errors."""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal server error occurred."},
    )


@app.get("/health", response_model=HealthResponse, tags=["Health"])
def get_health() -> HealthResponse:
    """Reports FastAPI server health and whether the scikit-learn model is loaded."""
    return HealthResponse(
        status="ok" if model_service.model_loaded else "degraded",
        model_loaded=model_service.model_loaded,
        model_name=model_service.model_name,
        is_synthetic_demo=model_service.is_synthetic_demo,
        dataset_source=model_service.dataset_source if model_service.model_loaded else None,
        evaluation_metrics=model_service.evaluation_metrics,
        error=model_service.load_error,
    )


@app.post(
    "/api/v1/predict",
    response_model=SinglePredictionResponse,
    tags=["Inference"],
)
def predict_single_flow(payload: FlowPredictRequest) -> SinglePredictionResponse:
    """Classifies a single network flow JSON payload using the trained Random Forest."""
    if not model_service.model_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=model_service.load_error
            or "Trained ML model is not loaded on the server.",
        )

    predictions = model_service.predict_flows([payload.model_dump()])
    return SinglePredictionResponse(**predictions[0])


@app.post(
    "/api/v1/predict/batch",
    response_model=BatchPredictionResponse,
    tags=["Inference"],
)
def predict_batch_flows(payload: BatchPredictRequest) -> BatchPredictionResponse:
    """Classifies a JSON batch of network flows and returns per-flow results and summary."""
    if not model_service.model_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=model_service.load_error
            or "Trained ML model is not loaded on the server.",
        )

    raw_items = [item.model_dump() for item in payload.flows]
    predictions = model_service.predict_flows(raw_items)

    return _build_batch_response(payload.flows, predictions)


@app.post(
    "/api/v1/predict/batch-csv",
    response_model=BatchPredictionResponse,
    tags=["Inference"],
)
async def predict_batch_csv(
    file: UploadFile = File(..., description="Network flow CSV file"),
) -> BatchPredictionResponse:
    """Accepts a multipart CSV file upload, validates rows with Pydantic, and classifies them."""
    if not model_service.model_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=model_service.load_error
            or "Trained ML model is not loaded on the server.",
        )

    filename = (file.filename or "").lower()
    if not filename.endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .csv files are accepted by /api/v1/predict/batch-csv.",
        )

    raw_bytes = await file.read(MAX_CSV_UPLOAD_BYTES + 1)
    if len(raw_bytes) > MAX_CSV_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Uploaded CSV exceeds the 10 MB limit.",
        )

    try:
        decoded = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file must be UTF-8 encoded.",
        ) from exc

    reader = csv.DictReader(io.StringIO(decoded))
    if not reader.fieldnames:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file must contain a header row.",
        )

    validated_flows: list[BatchFlowItem] = []
    for idx, row in enumerate(reader, start=1):
        if idx > MAX_BATCH_FLOWS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"CSV contains more than {MAX_BATCH_FLOWS} rows.",
            )

        norm = {
            (k or "").strip().lower().replace("_", "").replace(" ", ""): (v or "").strip()
            for k, v in row.items()
        }

        proto_raw = norm.get("protocol", norm.get("proto", "OTHER")).upper()
        protocol: ProtocolLiteral = (
            proto_raw if proto_raw in ("TCP", "UDP", "ICMP", "OTHER") else "OTHER"  # type: ignore[assignment]
        )

        try:
            flow_item = BatchFlowItem(
                id=f"flow-{idx}",
                row_number=idx,
                src_ip=norm.get("srcip", norm.get("sourceip", "0.0.0.0")) or "0.0.0.0",
                dst_ip=norm.get("dstip", norm.get("destinationip", "0.0.0.0")) or "0.0.0.0",
                src_port=int(float(norm.get("srcport", norm.get("sourceport", "0")) or 0)),
                dst_port=int(float(norm.get("dstport", norm.get("destinationport", "0")) or 0)),
                protocol=protocol,
                duration_ms=float(norm.get("durationms", norm.get("duration", "0")) or 0),
                src_bytes=float(norm.get("srcbytes", norm.get("sbytes", "0")) or 0),
                dst_bytes=float(norm.get("dstbytes", norm.get("dbytes", "0")) or 0),
                packet_count=max(
                    1,
                    int(float(norm.get("packetcount", norm.get("packets", "1")) or 1)),
                ),
                tcp_flags=norm.get("tcpflags", norm.get("flags", "")),
            )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid CSV value on row {idx}: {exc}",
            ) from exc

        validated_flows.append(flow_item)

    if not validated_flows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file contains no data rows.",
        )

    predictions = model_service.predict_flows([item.model_dump() for item in validated_flows])
    return _build_batch_response(validated_flows, predictions)


def _build_batch_response(
    flows: list[BatchFlowItem],
    predictions: list[dict[str, object]],
) -> BatchPredictionResponse:
    items: list[BatchPredictionItem] = []
    risk_breakdown: dict[RiskCategoryLiteral, int] = {
        "Low": 0,
        "Medium": 0,
        "High": 0,
        "Critical": 0,
    }
    suspicious_count = 0

    for flow, pred in zip(flows, predictions):
        risk = pred["risk_category"]
        risk_breakdown[risk] += 1  # type: ignore[index]
        if pred["is_suspicious"]:
            suspicious_count += 1

        items.append(
            BatchPredictionItem(
                id=flow.id,
                row_number=flow.row_number,
                src_ip=flow.src_ip,
                dst_ip=flow.dst_ip,
                **pred,  # type: ignore[arg-type]
            )
        )

    total = len(items)
    return BatchPredictionResponse(
        results=items,
        summary=BatchPredictionSummary(
            total_analyzed=total,
            normal_count=total - suspicious_count,
            suspicious_count=suspicious_count,
            risk_breakdown=risk_breakdown,
        ),
        model_name=model_service.model_name or "RandomForestClassifier",
        is_synthetic_demo=model_service.is_synthetic_demo,
        dataset_source=model_service.dataset_source,
        analyzed_at=datetime.now(timezone.utc).isoformat(),
    )
