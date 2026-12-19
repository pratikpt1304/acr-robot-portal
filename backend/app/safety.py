"""Independent deterministic SafetySupervisor.

Enforces hard limits regardless of user UI or AI requests:
- Latched software E-stop (highest priority)
- Automatic command expiry / watchdog timeout (default 500 ms)
- Server-side linear and angular speed caps
- Obstacle interlock blocking forward motion independently of the AI
- Explicit mode separation
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Optional

from app.bridge.base import HardwareBridge
from app.config import Settings
from app.models import ControlSource, RobotMode, TaskStatus
from app.state import RobotState
from app.store import TelemetryStore


@dataclass
class SafetyDecision:
    approved: bool
    reason: Optional[str] = None
    linear: float = 0.0
    angular: float = 0.0
    duration_ms: int = 0


class SafetySupervisor:
    """Authoritative safety layer between all command sources and HardwareBridge."""

    def __init__(
        self,
        settings: Settings,
        state: RobotState,
        bridge: HardwareBridge,
        store: TelemetryStore,
    ) -> None:
        self._settings = settings
        self._state = state
        self._bridge = bridge
        self._store = store

    def _get_front_obstacle_cm(self) -> Optional[float]:
        with self._state.lock():
            snap = self._state.latest_telemetry
        if snap is None:
            return None
        for d in snap.sensors.distances:
            if d.name == "front" and d.distance_cm.status == "ok" and d.distance_cm.value is not None:
                return float(d.distance_cm.value)
        return None

    def _is_source_allowed_for_mode(self, mode: RobotMode, source: ControlSource) -> bool:
        if source == ControlSource.SAFETY:
            return True
        if mode == RobotMode.MANUAL:
            return source == ControlSource.MANUAL_UI
        if mode == RobotMode.VOICE:
            return source == ControlSource.VOICE_AI
        if mode == RobotMode.AUTONOMY:
            return source == ControlSource.AUTONOMY
        return False

    def request_velocity(
        self,
        linear: float,
        angular: float,
        duration_ms: int,
        source: ControlSource,
        now: Optional[float] = None,
    ) -> SafetyDecision:
        ts = now if now is not None else time.monotonic()

        with self._state.lock():
            # 1. E-stop has absolute priority
            if self._state.estop_latched:
                self._bridge.stop_motors()
                self._state.clear_motion(ControlSource.SAFETY)
                self._store.record_event(
                    "safety",
                    "safety",
                    "Movement rejected: E-stop is latched",
                    {"source": source.value},
                )
                return SafetyDecision(approved=False, reason="E-stop is latched. Reset E-stop before moving.")

            # 2. Mode / authority separation
            if not self._is_source_allowed_for_mode(self._state.mode, source):
                msg = f"Command source '{source.value}' does not have authority in '{self._state.mode.value}' mode"
                self._store.record_event("warning", "safety", msg, {"source": source.value, "mode": self._state.mode.value})
                return SafetyDecision(approved=False, reason=msg)

            # 3. Clamp speed and duration bounds
            max_lin = min(self._state.max_speed, self._settings.robot_max_speed)
            max_ang = self._settings.robot_max_angular_speed
            clamped_linear = max(-max_lin, min(max_lin, float(linear)))
            clamped_angular = max(-max_ang, min(max_ang, float(angular)))
            clamped_duration = max(
                50,
                min(int(duration_ms), self._settings.robot_watchdog_timeout_ms),
            )

        # 4. Obstacle interlock (independent of AI and UI)
        front_cm = self._get_front_obstacle_cm()
        obstacle_blocked = front_cm is not None and front_cm < self._settings.robot_obstacle_stop_cm

        with self._state.lock():
            self._state.obstacle_distance_cm = front_cm
            self._state.obstacle_blocked = obstacle_blocked

        if obstacle_blocked and clamped_linear > 0.0:
            self._bridge.stop_motors()
            self._state.clear_motion(ControlSource.SAFETY)
            reason = (
                f"Obstacle interlock active: front distance {front_cm:.1f} cm "
                f"< threshold {self._settings.robot_obstacle_stop_cm:.1f} cm"
            )
            self._store.record_event(
                "safety",
                "obstacle",
                reason,
                {"distance_cm": front_cm, "threshold_cm": self._settings.robot_obstacle_stop_cm, "source": source.value},
            )
            return SafetyDecision(approved=False, reason=reason)

        # 5. Approve & execute bounded motion
        self._bridge.apply_velocity(clamped_linear, clamped_angular)
        self._state.set_motion(
            linear=clamped_linear,
            angular=clamped_angular,
            duration_ms=clamped_duration,
            source=source,
            now=ts,
        )
        return SafetyDecision(
            approved=True,
            linear=clamped_linear,
            angular=clamped_angular,
            duration_ms=clamped_duration,
        )

    def stop(self, reason: str = "user_stop", source: ControlSource = ControlSource.SAFETY) -> None:
        self._bridge.stop_motors()
        self._state.clear_motion(source)
        self._store.record_event("info", "drive", f"Robot stopped ({reason})", {"source": source.value})

    def trigger_estop(self, reason: str = "software_estop") -> None:
        self._bridge.stop_motors()
        with self._state.lock():
            self._state.estop_latched = True
            self._state.estop_reason = reason
            self._state.commanded_linear = 0.0
            self._state.commanded_angular = 0.0
            self._state.command_expires_at = 0.0
            self._state.last_command_source = ControlSource.SAFETY
            if self._state.active_task.status == TaskStatus.RUNNING:
                self._state.active_task.status = TaskStatus.PAUSED
                self._state.active_task.note = "Paused by E-stop"
        self._store.record_event("safety", "estop", f"E-STOP LATCHED: {reason}")

    def reset_estop(self, confirmed: bool) -> bool:
        if not confirmed:
            return False
        self._bridge.stop_motors()
        with self._state.lock():
            self._state.estop_latched = False
            self._state.estop_reason = None
            self._state.commanded_linear = 0.0
            self._state.commanded_angular = 0.0
            self._state.command_expires_at = 0.0
            self._state.watchdog_triggered = False
        self._store.record_event("safety", "estop", "E-stop deliberately reset by operator")
        return True

    def set_mode(self, mode: RobotMode) -> None:
        # Changing mode always stops current motion for safe handover
        self._bridge.stop_motors()
        authority_map = {
            RobotMode.MANUAL: ControlSource.MANUAL_UI,
            RobotMode.VOICE: ControlSource.VOICE_AI,
            RobotMode.AUTONOMY: ControlSource.AUTONOMY,
        }
        with self._state.lock():
            self._state.mode = mode
            self._state.authority = authority_map[mode]
            self._state.commanded_linear = 0.0
            self._state.commanded_angular = 0.0
            self._state.command_expires_at = 0.0
        self._store.record_event("info", "mode", f"Mode switched to {mode.value}")

    def check_watchdog_and_interlocks(self, now: Optional[float] = None) -> Optional[str]:
        """Called periodically by the control loop. Returns event message if a safety stop fired."""
        ts = now if now is not None else time.monotonic()

        # Check front obstacle interlock while moving forward
        front_cm = self._get_front_obstacle_cm()
        obstacle_blocked = front_cm is not None and front_cm < self._settings.robot_obstacle_stop_cm

        with self._state.lock():
            self._state.obstacle_distance_cm = front_cm
            self._state.obstacle_blocked = obstacle_blocked
            moving = abs(self._state.commanded_linear) > 1e-4 or abs(self._state.commanded_angular) > 1e-4
            moving_forward = self._state.commanded_linear > 1e-4
            expired = moving and self._state.command_expires_at > 0.0 and ts >= self._state.command_expires_at
            heartbeat_timeout = (
                moving
                and (ts - self._state.last_heartbeat_at) * 1000.0 >= self._settings.robot_watchdog_timeout_ms
            )
            network_dropped = moving and self._state.sim_faults.network_drop

        if moving_forward and obstacle_blocked:
            self._bridge.stop_motors()
            self._state.clear_motion(ControlSource.SAFETY)
            msg = f"Obstacle interlock stopped forward motion ({front_cm:.1f} cm)"
            self._store.record_event("safety", "obstacle", msg, {"distance_cm": front_cm})
            return msg

        if network_dropped:
            self._bridge.stop_motors()
            with self._state.lock():
                self._state.watchdog_triggered = True
            self._state.clear_motion(ControlSource.SAFETY)
            msg = "Watchdog stopped robot due to network loss"
            self._store.record_event("safety", "watchdog", msg)
            return msg

        if expired or heartbeat_timeout:
            self._bridge.stop_motors()
            with self._state.lock():
                self._state.watchdog_triggered = True
            self._state.clear_motion(ControlSource.SAFETY)
            reason = "command timeout" if expired else "heartbeat timeout"
            msg = f"Watchdog stopped robot ({reason})"
            self._store.record_event("safety", "watchdog", msg)
            return msg

        return None
