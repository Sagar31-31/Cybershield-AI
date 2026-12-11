
"""Memory-conscious CIC-IDS2017 Random Forest training."""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from app.config import DATA_DIR, MODEL_DIR
from app.preprocessing import FEATURE_COLUMNS
from ml.dataset_loader import (
    DatasetUnavailableError,
    build_synthetic_demo_dataset,
    load_cicids2017_dataset,
)


CANDIDATE_DIR = MODEL_DIR / "candidate"
CANDIDATE_MODEL = CANDIDATE_DIR / "random_forest_ids.joblib"
CANDIDATE_METADATA = CANDIDATE_DIR / "model_metadata.json"

MAX_SAMPLES_PER_CLASS = 10_000


def train_and_evaluate(
    *,
    data_dir: Path = DATA_DIR,
    allow_synthetic_demo: bool = False,
    n_estimators: int = 80,
    max_depth: int = 16,
    test_size: float = 0.2,
    random_state: int = 42,
) -> dict[str, object]:

    if allow_synthetic_demo:
        print("[WARNING] Synthetic demonstration training enabled.")
        dataset = build_synthetic_demo_dataset(random_state=random_state)
    else:
        dataset = load_cicids2017_dataset(data_dir=data_dir)

    X = dataset.features
    y = dataset.labels

    print("\nOriginal class distribution:")
    print(y.value_counts().to_string())

    # Keep every class, limiting large classes to control memory use.
    sample_parts = []

    for label in y.unique():
        class_indices = y[y == label].index

        if len(class_indices) > MAX_SAMPLES_PER_CLASS:
            class_indices = class_indices.to_series().sample(
                n=MAX_SAMPLES_PER_CLASS,
                random_state=random_state,
            ).values

        sample_parts.append(class_indices)

    selected_indices = sorted(
        index for part in sample_parts for index in part
    )

    X = X.iloc[selected_indices].reset_index(drop=True)
    y = y.iloc[selected_indices].reset_index(drop=True)

    print(f"\nSelected samples: {len(X):,}")
    print("Selected class distribution:")
    print(y.value_counts().to_string())

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        random_state=random_state,
        stratify=y,
    )

    del X
    del y

    pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            (
                "classifier",
                RandomForestClassifier(
                    n_estimators=n_estimators,
                    max_depth=max_depth,
                    class_weight="balanced_subsample",
                    random_state=random_state,
                    n_jobs=2,
                ),
            ),
        ]
    )

    print("\nTraining Random Forest...")
    pipeline.fit(X_train, y_train)

    print("Evaluating model...")
    y_pred = pipeline.predict(X_test)

    classifier = pipeline.named_steps["classifier"]
    class_labels = [str(label) for label in classifier.classes_]

    accuracy = float(accuracy_score(y_test, y_pred))
    precision = float(
        precision_score(y_test, y_pred, average="weighted", zero_division=0)
    )
    recall = float(
        recall_score(y_test, y_pred, average="weighted", zero_division=0)
    )
    f1 = float(
        f1_score(y_test, y_pred, average="weighted", zero_division=0)
    )

    cm = confusion_matrix(
        y_test, y_pred, labels=classifier.classes_
    ).tolist()

    report = classification_report(
        y_test,
        y_pred,
        labels=classifier.classes_,
        target_names=class_labels,
        output_dict=True,
        zero_division=0,
    )

    model_name = (
        "RandomForestClassifier (Synthetic Demo)"
        if dataset.is_synthetic_demo
        else "RandomForestClassifier (CIC-IDS2017 Candidate)"
    )

    CANDIDATE_DIR.mkdir(parents=True, exist_ok=True)

    joblib.dump(pipeline, CANDIDATE_MODEL)

    metadata = {
        "model_name": model_name,
        "algorithm": "RandomForestClassifier",
        "n_estimators": n_estimators,
        "max_depth": max_depth,
        "feature_columns": FEATURE_COLUMNS,
        "class_labels": class_labels,
        "dataset_source": dataset.dataset_source,
        "is_synthetic_demo": dataset.is_synthetic_demo,
        "source_files": dataset.source_files,
        "raw_row_count": dataset.raw_row_count,
        "cleaned_row_count": dataset.cleaned_row_count,
        "selected_samples": len(X_train) + len(X_test),
        "max_samples_per_class": MAX_SAMPLES_PER_CLASS,
        "train_samples": len(X_train),
        "test_samples": len(X_test),
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "evaluation_metrics": {
            "accuracy": round(accuracy, 4),
            "precision_weighted": round(precision, 4),
            "recall_weighted": round(recall, 4),
            "f1_weighted": round(f1, 4),
            "per_class": report,
            "confusion_matrix": {
                "labels": class_labels,
                "matrix": cm,
            },
        },
    }

    CANDIDATE_METADATA.write_text(
        json.dumps(metadata, indent=2),
        encoding="utf-8",
    )

    print("\n=== TRAINING COMPLETE ===")
    print(f"Model: {model_name}")
    print(f"Synthetic: {dataset.is_synthetic_demo}")
    print(f"Classes: {len(class_labels)}")
    print(f"Training samples: {len(X_train):,}")
    print(f"Testing samples: {len(X_test):,}")
    print(f"Accuracy: {accuracy:.4f}")
    print(f"Precision: {precision:.4f}")
    print(f"Recall: {recall:.4f}")
    print(f"F1-score: {f1:.4f}")
    print(f"Candidate model: {CANDIDATE_MODEL}")
    print(f"Candidate metadata: {CANDIDATE_METADATA}")

    return metadata


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--allow-synthetic-demo", action="store_true")
    parser.add_argument("--data-dir", type=Path, default=DATA_DIR)
    args = parser.parse_args()

    try:
        train_and_evaluate(
            data_dir=args.data_dir,
            allow_synthetic_demo=args.allow_synthetic_demo,
        )
    except DatasetUnavailableError as exc:
        print(f"\n[DATASET MISSING]\n{exc}", file=sys.stderr)
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
