"""Pydantic v2 request and response schemas aligned with frontend TypeScript interfaces."""

from __future__ import annotations

import ipaddress
import re
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


ProtocolLiteral = Literal["TCP", "UDP", "ICMP", "OTHER"]
RiskCategoryLiteral = Literal["Low", "Medium", "High", "Critical"]

_FLAGS_PATTERN = re.compile(r"^[A-Za-z0-9\-_,.\s—]{0,32}$")


class FlowPredictRequest(BaseModel):
    """Matches frontend SingleFlowInput serialized payload in src/services/apiClient.ts."""

    src_ip: str = Field(..., min_length=3, max_length=45, description="Source IPv4/IPv6 address")
    dst_ip: str = Field(..., min_length=3, max_length=45, description="Destination IPv4/IPv6 address")
    src_port: int = Field(..., ge=0, le=65535, description="Source TCP/UDP port")
    dst_port: int = Field(..., ge=0, le=65535, description="Destination TCP/UDP port")
    protocol: ProtocolLiteral = Field(..., description="Transport protocol")
    duration_ms: float = Field(..., ge=0.0, le=86_400_000.0, description="Flow duration in milliseconds")
    src_bytes: float = Field(..., ge=0.0, le=1e12, description="Bytes sent from source to destination")
    dst_bytes: float = Field(..., ge=0.0, le=1e12, description="Bytes sent from destination to source")
    packet_count: int = Field(..., ge=1, le=100_000_000, description="Total packets in flow")
    tcp_flags: str = Field(default="", max_length=32, description="TCP flag summary (e.g. SYN, ACK-PSH)")

    @field_validator("src_ip", "dst_ip")
    @classmethod
    def validate_ip_address(cls, value: str) -> str:
        cleaned = value.strip()
        try:
            ipaddress.ip_address(cleaned)
        except ValueError as exc:
            raise ValueError(f"Invalid IP address: '{value}'") from exc
        return cleaned

    @field_validator("tcp_flags")
    @classmethod
    def validate_tcp_flags(cls, value: str) -> str:
        cleaned = value.strip()
        if not _FLAGS_PATTERN.match(cleaned):
            raise ValueError("tcp_flags contains unsupported characters.")
        return cleaned


class BatchFlowItem(FlowPredictRequest):
    """Extends single flow input with optional client row identifiers."""

    id: Optional[str] = Field(default=None, max_length=64)
    row_number: Optional[int] = Field(default=None, ge=1)


class BatchPredictRequest(BaseModel):
    """JSON batch request containing multiple validated network flows."""

    flows: list[BatchFlowItem] = Field(..., min_length=1, max_length=5000)


class SinglePredictionResponse(BaseModel):
    """Matches frontend SinglePredictionResponse in src/types/traffic.ts plus risk_category."""

    prediction: str
    is_suspicious: bool
    confidence: float = Field(..., ge=0.0, le=1.0)
    risk_category: RiskCategoryLiteral
    model_name: str
    is_synthetic_demo: bool
    dataset_source: str
    analyzed_at: str


class BatchPredictionItem(SinglePredictionResponse):
    """Individual prediction row returned by POST /api/v1/predict/batch."""

    id: Optional[str] = None
    row_number: Optional[int] = None
    src_ip: str
    dst_ip: str


class BatchPredictionSummary(BaseModel):
    total_analyzed: int
    normal_count: int
    suspicious_count: int
    risk_breakdown: dict[RiskCategoryLiteral, int]


class BatchPredictionResponse(BaseModel):
    results: list[BatchPredictionItem]
    summary: BatchPredictionSummary
    model_name: str
    is_synthetic_demo: bool
    dataset_source: str
    analyzed_at: str


class HealthResponse(BaseModel):
    """Matches frontend checkBackendHealth expectations in src/services/apiClient.ts."""

    status: str
    model_loaded: bool
    model_name: Optional[str] = None
    is_synthetic_demo: bool = False
    dataset_source: Optional[str] = None
    evaluation_metrics: Optional[dict[str, object]] = None
    error: Optional[str] = None
