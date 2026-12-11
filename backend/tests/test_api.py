"""Automated pytest suite for CyberShield AI Module 2 FastAPI endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app, model_service


def test_health_endpoint():
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        body = response.json()
        assert "status" in body
        assert "model_loaded" in body
        assert body["model_loaded"] is True
        assert body["model_name"] is not None


def test_predict_single_valid_flow():
    with TestClient(app) as client:
        payload = {
            "src_ip": "192.168.1.24",
            "dst_ip": "10.0.0.5",
            "src_port": 52140,
            "dst_port": 443,
            "protocol": "TCP",
            "duration_ms": 145,
            "src_bytes": 1840,
            "dst_bytes": 12480,
            "packet_count": 22,
            "tcp_flags": "ACK-PSH",
        }
        response = client.post("/api/v1/predict", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert "prediction" in data
        assert isinstance(data["is_suspicious"], bool)
        assert 0.0 <= data["confidence"] <= 1.0
        assert data["risk_category"] in {"Low", "Medium", "High", "Critical"}
        assert "model_name" in data
        assert "analyzed_at" in data


def test_predict_single_invalid_inputs_return_422():
    with TestClient(app) as client:
        invalid_payload = {
            "src_ip": "not-an-ip",
            "dst_ip": "10.0.0.5",
            "src_port": 70000,
            "dst_port": -5,
            "protocol": "INVALID_PROTO",
            "duration_ms": -10,
            "src_bytes": 100,
            "dst_bytes": 100,
            "packet_count": 0,
            "tcp_flags": "SYN",
        }
        response = client.post("/api/v1/predict", json=invalid_payload)
        assert response.status_code == 422
        body = response.json()
        assert "errors" in body
        assert len(body["errors"]) >= 4


def test_predict_batch_json():
    with TestClient(app) as client:
        payload = {
            "flows": [
                {
                    "id": "flow-1",
                    "row_number": 1,
                    "src_ip": "192.168.1.14",
                    "dst_ip": "10.0.0.5",
                    "src_port": 51422,
                    "dst_port": 443,
                    "protocol": "TCP",
                    "duration_ms": 128,
                    "src_bytes": 2450,
                    "dst_bytes": 18420,
                    "packet_count": 24,
                    "tcp_flags": "ACK-PSH",
                },
                {
                    "id": "flow-2",
                    "row_number": 2,
                    "src_ip": "203.0.113.45",
                    "dst_ip": "10.0.0.5",
                    "src_port": 60112,
                    "dst_port": 22,
                    "protocol": "TCP",
                    "duration_ms": 14,
                    "src_bytes": 120,
                    "dst_bytes": 0,
                    "packet_count": 3,
                    "tcp_flags": "SYN",
                },
            ]
        }
        response = client.post("/api/v1/predict/batch", json=payload)
        assert response.status_code == 200
        body = response.json()
        assert body["summary"]["total_analyzed"] == 2
        assert len(body["results"]) == 2
        for item in body["results"]:
            assert item["risk_category"] in {"Low", "Medium", "High", "Critical"}


def test_predict_batch_csv_upload():
    csv_content = (
        "src_ip,dst_ip,src_port,dst_port,protocol,duration_ms,src_bytes,dst_bytes,packet_count,tcp_flags\n"
        "192.168.1.14,10.0.0.5,51422,443,TCP,128,2450,18420,24,ACK-PSH\n"
        "203.0.113.45,10.0.0.5,60112,22,TCP,14,120,0,3,SYN\n"
    )
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/predict/batch-csv",
            files={"file": ("sample.csv", csv_content.encode("utf-8"), "text/csv")},
        )
        assert response.status_code == 200
        assert response.json()["summary"]["total_analyzed"] == 2


def test_cors_allows_frontend_origin():
    origins_to_verify = [
        "http://localhost:3000",
        "https://ais-dev-6vwao6q3r4hfmov7shg2s4-656123496123.asia-northeast1.run.app",
    ]
    with TestClient(app) as client:
        for origin in origins_to_verify:
            response = client.options(
                "/api/v1/predict",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "POST",
                },
            )
            assert response.status_code == 200
            assert response.headers.get("access-control-allow-origin") == origin


def test_model_service_loaded_flag():
    assert model_service.model_loaded is True
