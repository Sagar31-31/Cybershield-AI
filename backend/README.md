# CyberShield AI — Python FastAPI & Scikit-learn Backend (Module 2)

This directory contains the decoupled Python backend and machine learning pipeline for **CyberShield AI**.

## Directory Structure

```text
backend/
├── app/
│   ├── config.py          # Directory paths, port 8001, and CORS origins
│   ├── main.py            # FastAPI app (/health, /api/v1/predict, /api/v1/predict/batch)
│   ├── ml_service.py      # Joblib model loader and risk categorization
│   ├── preprocessing.py   # Shared 12-feature flow extraction pipeline
│   └── schemas.py         # Pydantic v2 input/output validation schemas
├── data/
│   └── cicids2017/        # Place genuine CIC-IDS2017 CSV files here
├── ml/
│   ├── dataset_loader.py  # CIC-IDS2017 loader + explicit synthetic-demo flag
│   └── train_model.py     # Random Forest training, evaluation, and joblib export
├── models/                # Saved random_forest_ids.joblib and model_metadata.json
├── tests/
│   └── test_api.py        # Pytest API integration tests
└── requirements.txt
```

## Setup Instructions (Beginner-Friendly)

### 1. Create and activate a Python virtual environment
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate      # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Obtain the Real CIC-IDS2017 Dataset
1. Download `MachineLearningCSV.zip` from the Canadian Institute for Cybersecurity (UNB):
   https://www.unb.ca/cic/datasets/ids-2017.html
2. Extract one or more `.csv` files (for example, `Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv`) into `backend/data/cicids2017/`.
3. Train and evaluate the Random Forest model:
   ```bash
   python -m ml.train_model
   ```
   This computes Accuracy, Precision, Recall, F1-score, and the Confusion Matrix on a stratified 80/20 split, then saves `backend/models/random_forest_ids.joblib` and `backend/models/model_metadata.json`.

> **Synthetic Demonstration Mode (API Testing Only):**
> If you do not yet have the CIC-IDS2017 files downloaded and want to test the FastAPI pipeline end-to-end, run:
> ```bash
> python -m ml.train_model --allow-synthetic-demo
> ```
> CyberShield AI never runs synthetic training silently and tags all API responses with `is_synthetic_demo: true` when using a demo model.

### 3. Run the FastAPI Server
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```
Interactive Swagger API docs will be available at: http://localhost:8001/docs

### 4. Run Automated Tests
```bash
pytest -v
```
