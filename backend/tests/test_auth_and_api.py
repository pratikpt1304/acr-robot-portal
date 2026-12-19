"""API authentication, drive, E-stop, obstacle, and WebSocket integration tests."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _make_client() -> TestClient:
    settings = Settings(
        robot_dev_username="admin",
        robot_dev_password="secret",
        robot_jwt_secret="test-secret-key-with-plenty-of-length-12345",
        robot_db_path=":memory:",
        robot_simulation_mode=True,
        robot_obstacle_stop_cm=35.0,
    )
    app = create_app(settings)
    return TestClient(app)


def _auth_header(client: TestClient) -> tuple[dict[str, str], str]:
    resp = client.post("/api/auth/login", json={"username": "admin", "password": "secret"})
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}, token


def test_unauthenticated_requests_are_rejected() -> None:
    with _make_client() as client:
        assert client.get("/api/status").status_code == 401
        assert client.post("/api/drive", json={"linear": 0.1, "angular": 0.0}).status_code == 401
        assert client.post("/api/estop").status_code == 401
        assert client.get("/api/telemetry/battery").status_code == 401
        assert client.get("/video").status_code == 401


def test_login_and_drive_estop_flow() -> None:
    with _make_client() as client:
        headers, _ = _auth_header(client)

        status_resp = client.get("/api/status", headers=headers)
        assert status_resp.status_code == 200
        assert status_resp.json()["simulation_mode"] is True

        drive_resp = client.post("/api/drive", headers=headers, json={"linear": 0.5, "angular": 0.0, "duration_ms": 400})
        assert drive_resp.status_code == 200
        assert drive_resp.json()["approved"] is True
        assert drive_resp.json()["executed"]["linear"] == 0.30

        estop_resp = client.post("/api/estop", headers=headers)
        assert estop_resp.status_code == 200
        assert estop_resp.json()["estop_latched"] is True

        blocked = client.post("/api/drive", headers=headers, json={"linear": 0.1, "angular": 0.0})
        assert blocked.status_code == 200
        assert blocked.json()["approved"] is False

        reset_fail = client.post("/api/estop/reset", headers=headers, json={"confirmed": False})
        assert reset_fail.status_code == 400

        reset_ok = client.post("/api/estop/reset", headers=headers, json={"confirmed": True})
        assert reset_ok.status_code == 200
        assert reset_ok.json()["estop_latched"] is False


def test_sim_obstacle_blocks_forward_drive() -> None:
    from app.models import DistanceSensor, FieldReading

    with _make_client() as client:
        headers, _ = _auth_header(client)
        runtime = client.app.state.runtime  # type: ignore[attr-defined]
        snap = runtime.state.latest_telemetry
        snap.sensors.distances = [
            DistanceSensor(
                name="front",
                distance_cm=FieldReading[float](value=18.0, status="ok", unit="cm"),
                threshold_cm=35.0,
            )
        ]

        fwd = client.post("/api/drive", headers=headers, json={"linear": 0.2, "angular": 0.0})
        assert fwd.status_code == 200
        assert fwd.json()["approved"] is False
        assert "Obstacle interlock" in fwd.json()["reason"]


def test_websocket_requires_valid_token_and_streams_state() -> None:
    with _make_client() as client:
        _, token = _auth_header(client)
        with client.websocket_connect(f"/ws?token={token}") as ws:
            first = ws.receive_json()
            assert first["type"] == "robot_state"
            ws.send_json({"type": "ping", "ts": 1234})
            found_pong = False
            for _ in range(5):
                msg = ws.receive_json()
                if msg.get("type") == "pong":
                    assert msg["ts"] == 1234
                    found_pong = True
                    break
            assert found_pong
