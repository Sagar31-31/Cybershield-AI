"""Model loading and inference service backed by scikit-learn + joblib."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np

from app.config import MODEL_ARTIFACT_PATH, MODEL_DIR, MODEL_METADATA_PATH
from app.preprocessing import flows_to_dataframe
from app.schemas import RiskCategoryLiteral


def derive_risk_category(is_suspicious: bool, confidence: float) -> RiskCategoryLiteral:
    """Maps classification polarity and probability score to a clear risk tier."""
    if not is_suspicious:
        return "Low"
    if confidence >= 0.85:
        return "Critical"
    if confidence >= 0.65:
        return "High"
    return "Medium"


class ModelService:
    """Manages loading the serialized joblib pipeline and executing predictions."""

    def __init__(
        self,
        model_path: Path = MODEL_ARTIFACT_PATH,
        metadata_path: Path = MODEL_METADATA_PATH,
    ) -> None:
        self._model_dir = MODEL_DIR.resolve()
        self._model_path = model_path.resolve()
        self._metadata_path = metadata_path.resolve()
        self.pipeline: Any = None
        self.metadata: dict[str, Any] = {}
        self.model_loaded: bool = False
        self.load_error: str | None = None

    def load(self) -> None:
        """Loads the serialized Random Forest pipeline and metadata safely."""
        self.pipeline = None
        self.metadata = {}
        self.model_loaded = False
        self.load_error = None

        # Path confinement check inside MODEL_DIR
        if not str(self._model_path).startswith(str(self._model_dir)):
            self.load_error = "Model path is outside the authorized models directory."
            return

        if not self._model_path.exists():
            self.load_error = (
                f"Trained model artifact not found at '{self._model_path.name}'. "
                "Run 'python -m ml.train_model' (or '--allow-synthetic-demo' for API testing)."
            )
            return

        try:
            self.pipeline = joblib.load(self._model_path)
            if self._metadata_path.exists():
                self.metadata = json.loads(
                    self._metadata_path.read_text(encoding="utf-8")
                )
            self.model_loaded = True
        except Exception as exc:
            self.load_error = f"Failed to load joblib model artifact: {exc}"
            self.pipeline = None
            self.model_loaded = False

    @property
    def model_name(self) -> str | None:
        if not self.model_loaded:
            return None
        return str(self.metadata.get("model_name", "RandomForestClassifier"))

    @property
    def is_synthetic_demo(self) -> bool:
        return bool(self.metadata.get("is_synthetic_demo", False))

    @property
    def dataset_source(self) -> str:
        return str(self.metadata.get("dataset_source", "Unknown Dataset"))

    @property
    def evaluation_metrics(self) -> dict[str, Any] | None:
        metrics = self.metadata.get("evaluation_metrics")
        return metrics if isinstance(metrics, dict) else None

    def predict_flows(
        self, flows: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        """Runs preprocessing and Random Forest inference for one or more validated flows."""
        if not self.model_loaded or self.pipeline is None:
            raise RuntimeError(
                self.load_error or "Machine learning model is not loaded."
            )

        feature_df = flows_to_dataframe(flows)
        predicted_labels = self.pipeline.predict(feature_df)
        probabilities = self.pipeline.predict_proba(feature_df)
        analyzed_at = datetime.now(timezone.utc).isoformat()

        results: list[dict[str, Any]] = []
        for idx, raw_label in enumerate(predicted_labels):
            label_str = str(raw_label)
            prob_vector = probabilities[idx]
            confidence = float(np.max(prob_vector))
            is_suspicious = not label_str.lower().startswith("normal")
            risk_category = derive_risk_category(is_suspicious, confidence)

            results.append(
                {
                    "prediction": label_str,
                    "is_suspicious": is_suspicious,
                    "confidence": round(confidence, 4),
                    "risk_category": risk_category,
                    "model_name": self.model_name or "RandomForestClassifier",
                    "is_synthetic_demo": self.is_synthetic_demo,
                    "dataset_source": self.dataset_source,
                    "analyzed_at": analyzed_at,
                }
            )

        return results
