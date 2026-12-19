"""Phase 2 Assistant & TaskPlanner acceptance tests."""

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
        gemini_api_key="",  # Ensure offline rule-based fallback
    )
    app = create_app(settings)
    return TestClient(app)


def _auth_header(client: TestClient) -> dict[str, str]:
    resp = client.post("/api/auth/login", json={"username": "admin", "password": "secret"})
    assert resp.status_code == 200
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_ambiguous_move_asks_clarification_and_does_not_move() -> None:
    """Acceptance test #4a: 'go forward a bit' asks clarification and does NOT move."""
    with _make_client() as client:
        headers = _auth_header(client)
        client.post("/api/mode", headers=headers, json={"mode": "voice"})

        resp = client.post("/api/assistant/message", headers=headers, json={"text": "go forward a bit"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["needs_clarification"] is True
        assert data["provider"] == "offline_rule_based"
        assert data["tool_calls"] == []

        status = client.get("/api/status", headers=headers).json()
        assert status["moving"] is False


def test_stop_command_stops_immediately() -> None:
    """Acceptance test #4b: 'stop' stops the robot immediately."""
    with _make_client() as client:
        headers = _auth_header(client)
        client.post("/api/mode", headers=headers, json={"mode": "voice"})
        # Trigger bounded move via explicit assistant request
        mv = client.post(
            "/api/assistant/message",
            headers=headers,
            json={"text": "move forward at 20% for 0.4 seconds"},
        )
        assert mv.status_code == 200
        assert mv.json()["tool_calls"][0]["approved"] is True

        stop_resp = client.post("/api/assistant/message", headers=headers, json={"text": "stop"})
        assert stop_resp.status_code == 200
        assert stop_resp.json()["tool_calls"][0]["tool"] == "stop_robot"
        assert client.get("/api/status", headers=headers).json()["moving"] is False


def test_battery_unavailable_never_guesses() -> None:
    """Acceptance test #5: unavailable battery reports unavailable and does not guess."""
    with _make_client() as client:
        headers = _auth_header(client)
        client.post("/api/sim/faults", headers=headers, json={"battery_sensor_lost": True})

        resp = client.post(
            "/api/assistant/message",
            headers=headers,
            json={"text": "what is my battery level?"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "unavailable" in data["reply"].lower()
        assert "%" not in data["reply"]


def test_camera_loss_pauses_vision_task() -> None:
    """Acceptance test #6: camera loss reports unavailable and pauses vision-dependent task."""
    with _make_client() as client:
        headers = _auth_header(client)
        client.post("/api/sim/faults", headers=headers, json={"camera_lost": True})

        resp = client.post(
            "/api/assistant/message",
            headers=headers,
            json={"text": "look around and find a chair"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "unavailable" in data["reply"].lower()
        assert data["task"]["status"] == "paused"
