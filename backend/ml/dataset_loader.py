
"""Memory-efficient CIC-IDS2017 dataset loading and preprocessing."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

from app.preprocessing import FEATURE_COLUMNS, build_feature_dict


class DatasetUnavailableError(FileNotFoundError):
    """Raised when genuine CIC-IDS2017 CSV files are unavailable."""


@dataclass
class LoadedDataset:
    features: pd.DataFrame
    labels: pd.Series
    dataset_source: str
    is_synthetic_demo: bool
    source_files: list[str]
    raw_row_count: int
    cleaned_row_count: int


_REQUIRED_COLUMNS = {
    "destinationport",
    "flowduration",
    "totalfwdpackets",
    "totalbackwardpackets",
    "totallengthoffwdpackets",
    "totallengthofbwdpackets",
    "synflagcount",
    "ackflagcount",
    "rstflagcount",
    "pshflagcount",
    "label",
}

CHUNK_SIZE = 50_000


def _norm(col: str) -> str:
    return col.strip().lower().replace(" ", "").replace("_", "")


def _missing_dataset_message(data_dir: Path) -> str:
    return (
        f"Real CIC-IDS2017 CSV files were not found in '{data_dir}'.\n"
        "Download and extract the official CIC-IDS2017 CSV dataset."
    )


def load_cicids2017_dataset(data_dir: Path) -> LoadedDataset:
    """Load CIC-IDS2017 using selected columns and memory-efficient arrays."""

    if not data_dir.exists():
        raise DatasetUnavailableError(_missing_dataset_message(data_dir))

    csv_files = sorted(data_dir.glob("*.csv"))

    if not csv_files:
        raise DatasetUnavailableError(_missing_dataset_message(data_dir))

    feature_chunks: list[np.ndarray] = []
    label_chunks: list[np.ndarray] = []
    label_to_code: dict[str, int] = {}
    source_file_names: list[str] = []

    total_raw_rows = 0
    total_cleaned_rows = 0

    def numeric(df: pd.DataFrame, column: str) -> np.ndarray:
        return pd.to_numeric(
            df[column], errors="coerce"
        ).to_numpy(dtype=np.float64, na_value=np.nan)

    for csv_path in csv_files:
        print(f"\nReading: {csv_path.name}")

        try:
            header = pd.read_csv(csv_path, nrows=0)
        except pd.errors.EmptyDataError:
            raise ValueError(f"CSV file is empty: {csv_path.name}")

        col_map = {_norm(col): col for col in header.columns}
        missing = _REQUIRED_COLUMNS - set(col_map)

        if missing:
            raise ValueError(
                f"{csv_path.name} is missing columns: {sorted(missing)}"
            )

        selected_columns = [
            col_map[name] for name in _REQUIRED_COLUMNS
        ]

        source_file_names.append(csv_path.name)

        try:
            reader = pd.read_csv(
                csv_path,
                usecols=selected_columns,
                chunksize=CHUNK_SIZE,
                low_memory=False,
            )

            for chunk_number, df in enumerate(reader, start=1):
                raw_count = len(df)
                total_raw_rows += raw_count

                raw_labels = df[col_map["label"]].astype("string").str.strip()

                valid_label = (
                    raw_labels.notna()
                    & raw_labels.ne("")
                ).to_numpy()

                dst_port = numeric(df, col_map["destinationport"])
                duration_ms = numeric(df, col_map["flowduration"]) / 1000.0

                fwd_packets = numeric(df, col_map["totalfwdpackets"])
                bwd_packets = numeric(df, col_map["totalbackwardpackets"])
                packet_count = fwd_packets + bwd_packets

                src_bytes = numeric(df, col_map["totallengthoffwdpackets"])
                dst_bytes = numeric(df, col_map["totallengthofbwdpackets"])

                has_syn = (
                    numeric(df, col_map["synflagcount"]) > 0
                ).astype(np.float64)
                has_ack = (
                    numeric(df, col_map["ackflagcount"]) > 0
                ).astype(np.float64)
                has_rst = (
                    numeric(df, col_map["rstflagcount"]) > 0
                ).astype(np.float64)
                has_psh = (
                    numeric(df, col_map["pshflagcount"]) > 0
                ).astype(np.float64)

                safe_packets = np.maximum(packet_count, 1.0)
                safe_duration = np.maximum(duration_ms, 0.0)
                safe_src = np.maximum(src_bytes, 0.0)
                safe_dst = np.maximum(dst_bytes, 0.0)

                bytes_per_packet = (
                    safe_src + safe_dst
                ) / safe_packets

                bytes_ratio = (
                    safe_src / np.maximum(safe_dst, 1.0)
                )

                packets_per_sec = (
                    safe_packets
                    / np.maximum(safe_duration / 1000.0, 0.001)
                )

                feature_matrix = np.column_stack([
                    np.clip(dst_port, 0, 65535),
                    safe_duration,
                    safe_src,
                    safe_dst,
                    safe_packets,
                    bytes_per_packet,
                    bytes_ratio,
                    packets_per_sec,
                    has_syn,
                    has_ack,
                    has_rst,
                    has_psh,
                ])

                valid_rows = (
                    valid_label
                    & np.isfinite(feature_matrix).all(axis=1)
                )

                cleaned_count = int(valid_rows.sum())
                total_cleaned_rows += cleaned_count

                if cleaned_count:
                    clean_features = feature_matrix[valid_rows].astype(
                        np.float32, copy=False
                    )

                    clean_labels = (
                        raw_labels.to_numpy(dtype=object)[valid_rows]
                    )

                    codes = np.empty(cleaned_count, dtype=np.int32)

                    for i, raw_label in enumerate(clean_labels):
                        normalized = (
                            "Normal"
                            if raw_label.upper() == "BENIGN"
                            else f"Suspicious ({raw_label})"
                        )

                        if normalized not in label_to_code:
                            label_to_code[normalized] = len(label_to_code)

                        codes[i] = label_to_code[normalized]

                    feature_chunks.append(clean_features)
                    label_chunks.append(codes)

                print(
                    f"  Chunk {chunk_number}: "
                    f"{raw_count:,} raw, "
                    f"{cleaned_count:,} cleaned"
                )

        except pd.errors.EmptyDataError:
            raise ValueError(f"CSV file is empty: {csv_path.name}")

    if not feature_chunks:
        raise ValueError("No valid CIC-IDS2017 records were loaded.")

    print("\nCombining processed chunks...")

    combined_features = np.concatenate(feature_chunks, axis=0)
    combined_codes = np.concatenate(label_chunks)

    features = pd.DataFrame(
        combined_features,
        columns=FEATURE_COLUMNS,
        copy=False,
    )

    categories = [
        label for label, code in
        sorted(label_to_code.items(), key=lambda item: item[1])
    ]

    labels = pd.Series(
        pd.Categorical.from_codes(
            combined_codes,
            categories=categories,
        ),
        name="label",
    )

    del feature_chunks
    del label_chunks
    del combined_features
    del combined_codes

    print("\n=== DATASET LOADING SUMMARY ===")
    print(f"Source files: {len(source_file_names)}")
    print(f"Raw rows: {total_raw_rows:,}")
    print(f"Cleaned rows: {total_cleaned_rows:,}")
    print(f"Feature shape: {features.shape}")
    print(f"Feature data type: {features.dtypes.iloc[0]}")
    print(f"Number of classes: {labels.nunique()}")
    print("\nClass distribution:")
    print(labels.value_counts().to_string())

    return LoadedDataset(
        features=features,
        labels=labels,
        dataset_source=f"CIC-IDS2017 ({len(source_file_names)} CSV files)",
        is_synthetic_demo=False,
        source_files=source_file_names,
        raw_row_count=total_raw_rows,
        cleaned_row_count=total_cleaned_rows,
    )


def build_synthetic_demo_dataset(
    n_samples: int = 2400,
    random_state: int = 42,
) -> LoadedDataset:
    """Generate synthetic data only for explicit pipeline testing."""

    rng = np.random.default_rng(random_state)
    rows: list[dict[str, float]] = []
    labels: list[str] = []

    half = n_samples // 2

    for _ in range(half):
        dst_port = int(rng.choice([80, 443, 53, 5432, 8080]))
        duration_ms = float(rng.uniform(15, 1400))
        src_bytes = float(rng.integers(180, 6500))
        dst_bytes = float(rng.integers(400, 32000))
        packet_count = int(rng.integers(4, 48))

        rows.append(build_feature_dict(
            dst_port=dst_port,
            duration_ms=duration_ms,
            src_bytes=src_bytes,
            dst_bytes=dst_bytes,
            packet_count=packet_count,
            tcp_flags="ACK-PSH",
        ))
        labels.append("Normal")

    for idx in range(n_samples - half):
        if idx % 2 == 0:
            dst_port = int(rng.choice([21, 22, 23, 445, 3306, 3389]))
            duration_ms = float(rng.uniform(1, 25))
            src_bytes = float(rng.integers(40, 220))
            dst_bytes = float(rng.integers(0, 64))
            packet_count = int(rng.integers(1, 5))
            flags = "SYN"
            label = "Suspicious (Demo-PortScan)"
        else:
            dst_port = int(rng.choice([80, 443, 8080]))
            duration_ms = float(rng.uniform(50, 5000))
            src_bytes = float(rng.integers(45000, 350000))
            dst_bytes = float(rng.integers(0, 1800))
            packet_count = int(rng.integers(120, 950))
            flags = "SYN-ACK"
            label = "Suspicious (Demo-DoS)"

        rows.append(build_feature_dict(
            dst_port=dst_port,
            duration_ms=duration_ms,
            src_bytes=src_bytes,
            dst_bytes=dst_bytes,
            packet_count=packet_count,
            tcp_flags=flags,
        ))
        labels.append(label)

    df = pd.DataFrame(rows, columns=FEATURE_COLUMNS)

    return LoadedDataset(
        features=df,
        labels=pd.Series(labels, name="label"),
        dataset_source=(
            "Synthetic Demonstration Data "
            "(Pipeline Test Only — Not Real CIC-IDS2017)"
        ),
        is_synthetic_demo=True,
        source_files=["synthetic_demo_generator"],
        raw_row_count=n_samples,
        cleaned_row_count=n_samples,
    )
