"""Shared feature extraction pipeline for training (CIC-IDS2017) and FastAPI inference.

Using one deterministic feature builder guarantees zero train-serve skew between
the scikit-learn training script and live REST API endpoints.
"""

from __future__ import annotations

from typing import Iterable, Mapping, Any
import numpy as np
import pandas as pd

# Exact ordered feature columns fed into the scikit-learn Pipeline
FEATURE_COLUMNS: list[str] = [
    "dst_port",
    "duration_ms",
    "src_bytes",
    "dst_bytes",
    "packet_count",
    "bytes_per_packet",
    "bytes_ratio",
    "packets_per_sec",
    "has_syn",
    "has_ack",
    "has_rst",
    "has_psh",
]


def _extract_flag_bits(tcp_flags: str) -> tuple[int, int, int, int]:
    upper = (tcp_flags or "").upper()
    return (
        1 if "SYN" in upper else 0,
        1 if "ACK" in upper else 0,
        1 if "RST" in upper else 0,
        1 if "PSH" in upper else 0,
    )


def build_feature_dict(
    *,
    dst_port: int | float,
    duration_ms: float,
    src_bytes: float,
    dst_bytes: float,
    packet_count: int | float,
    tcp_flags: str = "",
    has_syn: int | None = None,
    has_ack: int | None = None,
    has_rst: int | None = None,
    has_psh: int | None = None,
) -> dict[str, float]:
    """Converts raw flow attributes into the 12 numerical model features."""
    safe_duration_ms = max(float(duration_ms), 0.0)
    safe_src_bytes = max(float(src_bytes), 0.0)
    safe_dst_bytes = max(float(dst_bytes), 0.0)
    safe_packets = max(float(packet_count), 1.0)

    total_bytes = safe_src_bytes + safe_dst_bytes
    bytes_per_packet = total_bytes / safe_packets
    bytes_ratio = safe_src_bytes / max(safe_dst_bytes, 1.0)
    packets_per_sec = safe_packets / max(safe_duration_ms / 1000.0, 0.001)

    flag_syn, flag_ack, flag_rst, flag_psh = _extract_flag_bits(tcp_flags)

    return {
        "dst_port": float(max(0, min(65535, int(dst_port)))),
        "duration_ms": safe_duration_ms,
        "src_bytes": safe_src_bytes,
        "dst_bytes": safe_dst_bytes,
        "packet_count": safe_packets,
        "bytes_per_packet": bytes_per_packet,
        "bytes_ratio": bytes_ratio,
        "packets_per_sec": packets_per_sec,
        "has_syn": float(has_syn if has_syn is not None else flag_syn),
        "has_ack": float(has_ack if has_ack is not None else flag_ack),
        "has_rst": float(has_rst if has_rst is not None else flag_rst),
        "has_psh": float(has_psh if has_psh is not None else flag_psh),
    }


def flows_to_dataframe(flows: Iterable[Mapping[str, Any]]) -> pd.DataFrame:
    """Transforms a sequence of validated flow dictionaries into a feature DataFrame."""
    rows = [
        build_feature_dict(
            dst_port=item["dst_port"],
            duration_ms=item["duration_ms"],
            src_bytes=item["src_bytes"],
            dst_bytes=item["dst_bytes"],
            packet_count=item["packet_count"],
            tcp_flags=str(item.get("tcp_flags", "")),
        )
        for item in flows
    ]
    df = pd.DataFrame(rows, columns=FEATURE_COLUMNS)
    df.replace([np.inf, -np.inf], np.nan, inplace=True)
    return df
