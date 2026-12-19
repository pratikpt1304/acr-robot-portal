"""Phase 3 tests: SerialBridge UART protocol, /api/stt, and supervised follow safety checks."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.bridge.serial_bridge import (
    encode_stop_packet,
    encode_velocity_packet,
    parse_mcu_telemetry_line,
)
from app.bridge.simulated import SimulatedBridge
from app.config import Settings
from app.main import create_app
from app.models import Detection, DetectionsPayload, RobotMode
from app.safety import SafetySupervisor
from app.state import RobotState
from app.store import TelemetryStore
from app.tools import ToolRegistry


def test_serial_protocol_encode_and_parse() -> None:
    vel_pkt = encode_velocity_packet(1.5, -0.25, 7)
    parsed_vel = json.loads(vel_pkt.decode("utf-8"))
    assert parsed_vel == {"cmd": "vel", "lin": 1.0, "ang": -0.25, "seq": 7}

    stop_pkt = encode_stop_packet(8)
    assert json.loads(stop_pkt.decode("utf-8")) == {"cmd": "stop", "seq": 8}

    tel = parse_mcu_telemetry_line('{"v":12.1,"i":1.3,"rpm":[30,30,29,31],"dist_cm":82.5}\n')
    assert tel is not None
    assert tel["v"] == 12.1
    assert parse_mcu_telemetry_line("not-json") is None


def test_supervised_follow_enforces_mode_camera_and_target() -> None:
    settings = Settings(robot_db_path=":memory:", robot_max_speed=0.3)
    state = RobotState(settings)
    bridge = SimulatedBridge(settings, state.sim_faults)
    store = TelemetryStore(Path(":memory:"))
    safety = SafetySupervisor(settings, state, bridge, store)
    tools = ToolRegistry(state, safety)

    state.latest_detections = DetectionsPayload(
        timestamp=1.0,
        camera_status="ok",
        fps=15.0,
        detections=[Detection(class_name="person", confidence=0.9, bbox=[0.3, 0.2, 0.2, 0.5], track_id="p-1")],
    )

    # Requires autonomy mode
    r_mode = tools.execute("start_follow_task", {"target_id": "p-1", "max_speed": 0.2})
    assert r_mode.approved is False

    # Approved in autonomy mode when target is visible and camera OK
    safety.set_mode(RobotMode.AUTONOMY)
    r_ok = tools.execute("start_follow_task", {"target_id": "p-1", "max_speed": 0.2})
    assert r_ok.approved is True
    assert r_ok.result["following"] == "p-1"

    # Rejected if camera lost
    state.latest_detections.camera_status = "unavailable"
    r_cam = tools.execute("start_follow_task", {"target_id": "p-1", "max_speed": 0.2})
    assert r_cam.approved is False
    assert "camera" in (r_cam.reason or "").lower()
    store.close()


def test_stt_endpoint_requires_auth_and_accepts_transcript() -> None:
    settings = Settings(
        robot_dev_username="admin",
        robot_dev_password="secret",
        robot_jwt_secret="test-secret-key-with-plenty-of-length-12345",
        robot_db_path=":memory:",
    )
    with TestClient(create_app(settings)) as client:
        assert client.post("/api/stt", json={"transcript": "stop"}).status_code == 401
        login = client.post("/api/auth/login", json={"username": "admin", "password": "secret"})
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        resp = client.post("/api/stt", headers=headers, json={"transcript": "what is my battery"})
        assert resp.status_code == 200
        assert resp.json()["text"] == "what is my battery"
