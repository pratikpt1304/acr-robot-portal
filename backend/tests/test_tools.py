"""ToolRegistry tests — verifies allow-list, validation, and unavailable sensor handling."""

from __future__ import annotations

from pathlib import Path

from app.bridge.simulated import SimulatedBridge
from app.config import Settings
from app.models import RobotMode
from app.safety import SafetySupervisor
from app.state import RobotState
from app.store import TelemetryStore
from app.tools import ToolRegistry


def _make_tools() -> tuple[RobotState, SimulatedBridge, TelemetryStore, SafetySupervisor, ToolRegistry]:
    settings = Settings(robot_db_path=":memory:")
    state = RobotState(settings)
    bridge = SimulatedBridge(settings, state.sim_faults)
    store = TelemetryStore(Path(":memory:"))
    safety = SafetySupervisor(settings, state, bridge, store)
    state.latest_telemetry = bridge.read_telemetry()
    tools = ToolRegistry(state, safety)
    return state, bridge, store, safety, tools


def test_unknown_tool_is_rejected() -> None:
    _, _, store, _, tools = _make_tools()
    res = tools.execute("run_gpio_pwm", {"pin": 18, "duty": 0.9})
    assert res.approved is False
    assert "not in the allow-list" in (res.reason or "")
    store.close()


def test_battery_tool_reports_unavailable_not_fabricated() -> None:
    state, bridge, store, _, tools = _make_tools()
    state.sim_faults.battery_sensor_lost = True
    state.latest_telemetry = bridge.read_telemetry()

    res = tools.execute("get_battery_status")
    assert res.approved is True
    assert res.result["voltage_v"]["value"] is None
    assert res.result["voltage_v"]["status"] == "unavailable"
    assert res.result["estimated_soc_pct"]["value"] is None
    store.close()


def test_set_drive_velocity_respects_mode_and_estop() -> None:
    _, _, store, safety, tools = _make_tools()
    # Rejected in MANUAL mode
    r1 = tools.execute("set_drive_velocity", {"linear_speed": 0.2, "angular_speed": 0.0, "duration": 0.4})
    assert r1.approved is False

    # Approved in VOICE mode
    safety.set_mode(RobotMode.VOICE)
    r2 = tools.execute("set_drive_velocity", {"linear_speed": 0.8, "angular_speed": 0.0, "duration": 2.0})
    assert r2.approved is True
    assert r2.result["executed_linear"] == 0.30
    assert r2.result["duration_ms"] == 500

    # stop_robot is always allowed
    r_stop = tools.execute("stop_robot", {"reason": "test"})
    assert r_stop.approved is True

    # E-stop blocks tool execution
    safety.trigger_estop("test")
    r3 = tools.execute("set_drive_velocity", {"linear_speed": 0.1, "angular_speed": 0.0, "duration": 0.3})
    assert r3.approved is False
    store.close()


def test_follow_task_requires_autonomy_camera_and_target() -> None:
    _, _, store, _, tools = _make_tools()
    res = tools.execute("start_follow_task", {"target_id": "p-1", "max_speed": 0.2})
    assert res.approved is False
    assert "autonomy" in (res.reason or "").lower()
    store.close()


def test_invalid_arguments_are_rejected() -> None:
    _, _, store, _, tools = _make_tools()
    res = tools.execute("set_drive_velocity", {"linear_speed": 999.0, "angular_speed": 0.0, "duration": 0.3})
    assert res.approved is False
    assert "Invalid arguments" in (res.reason or "")
    store.close()
