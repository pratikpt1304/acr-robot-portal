"""SafetySupervisor tests — verifies all non-negotiable Phase 1 safety invariants."""

from __future__ import annotations

from pathlib import Path

from app.bridge.simulated import SimulatedBridge
from app.config import Settings
from app.models import ControlSource, RobotMode
from app.safety import SafetySupervisor
from app.state import RobotState
from app.store import TelemetryStore


def _make_rig() -> tuple[Settings, RobotState, SimulatedBridge, TelemetryStore, SafetySupervisor]:
    settings = Settings(
        robot_max_speed=0.30,
        robot_max_angular_speed=0.60,
        robot_watchdog_timeout_ms=500,
        robot_obstacle_stop_cm=35.0,
        robot_db_path=":memory:",
    )
    state = RobotState(settings)
    bridge = SimulatedBridge(settings, state.sim_faults)
    store = TelemetryStore(Path(":memory:"))
    supervisor = SafetySupervisor(settings, state, bridge, store)
    state.latest_telemetry = bridge.read_telemetry()
    return settings, state, bridge, store, supervisor


def test_estop_stops_motion_and_blocks_until_reset() -> None:
    _, state, bridge, store, safety = _make_rig()
    d = safety.request_velocity(0.25, 0.0, 500, ControlSource.MANUAL_UI, now=10.0)
    assert d.approved is True
    assert state.is_moving() is True

    safety.trigger_estop("test_estop")
    assert state.estop_latched is True
    assert state.is_moving() is False
    assert all(v == 0.0 for v in bridge.get_motor_targets().values())

    # Attempting to drive while latched must fail
    rejected = safety.request_velocity(0.2, 0.0, 500, ControlSource.MANUAL_UI, now=10.1)
    assert rejected.approved is False
    assert "E-stop" in (rejected.reason or "")

    # Unconfirmed reset must fail
    assert safety.reset_estop(confirmed=False) is False
    assert state.estop_latched is True

    # Deliberate confirmed reset clears latch (stays stopped)
    assert safety.reset_estop(confirmed=True) is True
    assert state.estop_latched is False
    assert state.is_moving() is False
    store.close()


def test_speed_and_duration_are_clamped_server_side() -> None:
    _, _, _, store, safety = _make_rig()
    decision = safety.request_velocity(1.0, -1.0, 4000, ControlSource.MANUAL_UI, now=20.0)
    assert decision.approved is True
    assert decision.linear == 0.30
    assert decision.angular == -0.60
    assert decision.duration_ms == 500
    store.close()


def test_watchdog_stops_robot_after_command_expiry() -> None:
    _, state, bridge, store, safety = _make_rig()
    d = safety.request_velocity(0.2, 0.0, 300, ControlSource.MANUAL_UI, now=100.0)
    assert d.approved is True

    # Before expiry: keeps running
    assert safety.check_watchdog_and_interlocks(now=100.2) is None
    assert state.is_moving() is True

    # At/after expiry: stops automatically
    msg = safety.check_watchdog_and_interlocks(now=100.35)
    assert msg is not None
    assert state.is_moving() is False
    assert state.watchdog_triggered is True
    assert all(v == 0.0 for v in bridge.get_motor_targets().values())
    store.close()


def test_obstacle_interlock_blocks_forward_allows_reverse() -> None:
    from app.models import DistanceSensor, FieldReading

    _, state, bridge, store, safety = _make_rig()
    snap = bridge.read_telemetry()
    snap.sensors.distances = [
        DistanceSensor(
            name="front",
            distance_cm=FieldReading[float](value=20.0, status="ok", unit="cm"),
            threshold_cm=35.0,
        )
    ]
    state.latest_telemetry = snap

    fwd = safety.request_velocity(0.2, 0.0, 400, ControlSource.MANUAL_UI, now=50.0)
    assert fwd.approved is False
    assert "Obstacle interlock" in (fwd.reason or "")
    assert state.is_moving() is False

    # Reversing away from obstacle is still allowed
    rev = safety.request_velocity(-0.15, 0.0, 400, ControlSource.MANUAL_UI, now=50.1)
    assert rev.approved is True
    assert rev.linear == -0.15
    store.close()


def test_mode_separation_rejects_wrong_source() -> None:
    _, state, _, store, safety = _make_rig()
    assert state.mode == RobotMode.MANUAL

    # Voice AI cannot drive while in MANUAL mode
    d = safety.request_velocity(0.1, 0.0, 400, ControlSource.VOICE_AI, now=5.0)
    assert d.approved is False
    assert "authority" in (d.reason or "")

    # Switching mode stops robot and transfers authority
    safety.set_mode(RobotMode.VOICE)
    assert state.mode == RobotMode.VOICE
    d_ok = safety.request_velocity(0.1, 0.0, 400, ControlSource.VOICE_AI, now=5.1)
    assert d_ok.approved is True
    store.close()
