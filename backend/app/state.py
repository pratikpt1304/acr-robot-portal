"""Single source of truth for runtime robot state."""

from __future__ import annotations

import threading
import time
from typing import List, Optional

from app.config import Settings
from app.models import (
    ActiveTask,
    ControlSource,
    DetectionsPayload,
    RobotMode,
    RobotStatusResponse,
    SensorStatus,
    SimFaultsState,
    TaskStatus,
    TelemetrySnapshot,
)


class RobotState:
    """Thread-safe shared state container for the robot portal."""

    def __init__(self, settings: Settings) -> None:
        self._lock = threading.RLock()
        self.simulation_mode: bool = settings.robot_simulation_mode
        self.mode: RobotMode = RobotMode.MANUAL
        self.authority: ControlSource = ControlSource.MANUAL_UI
        self.estop_latched: bool = False
        self.estop_reason: Optional[str] = None

        self.commanded_linear: float = 0.0
        self.commanded_angular: float = 0.0
        self.command_expires_at: float = 0.0
        self.last_heartbeat_at: float = 0.0
        self.last_command_at: Optional[float] = None
        self.last_command_source: ControlSource = ControlSource.NONE
        self.watchdog_triggered: bool = False

        self.max_speed: float = settings.robot_max_speed
        self.obstacle_blocked: bool = False
        self.obstacle_distance_cm: Optional[float] = None
        self.connection_ok: bool = True
        self.camera_status: SensorStatus = "ok"
        self.active_task: ActiveTask = ActiveTask()

        self.latest_telemetry: Optional[TelemetrySnapshot] = None
        self.latest_detections: Optional[DetectionsPayload] = None
        self.battery_history: List[dict] = []
        self.sim_faults: SimFaultsState = SimFaultsState()

    def lock(self) -> threading.RLock:
        return self._lock

    def set_motion(
        self,
        linear: float,
        angular: float,
        duration_ms: int,
        source: ControlSource,
        now: Optional[float] = None,
    ) -> None:
        ts = now if now is not None else time.monotonic()
        with self._lock:
            self.commanded_linear = linear
            self.commanded_angular = angular
            self.command_expires_at = ts + (duration_ms / 1000.0)
            self.last_command_at = ts
            self.last_heartbeat_at = ts
            self.last_command_source = source
            self.watchdog_triggered = False

    def clear_motion(self, source: ControlSource = ControlSource.SAFETY) -> None:
        with self._lock:
            self.commanded_linear = 0.0
            self.commanded_angular = 0.0
            self.command_expires_at = 0.0
            self.last_command_source = source

    def record_heartbeat(self, now: Optional[float] = None) -> None:
        ts = now if now is not None else time.monotonic()
        with self._lock:
            self.last_heartbeat_at = ts
            self.connection_ok = True

    def is_moving(self) -> bool:
        with self._lock:
            return abs(self.commanded_linear) > 1e-4 or abs(self.commanded_angular) > 1e-4

    def record_battery_point(self, timestamp: float, voltage: Optional[float], current: Optional[float], soc: Optional[float]) -> None:
        with self._lock:
            self.battery_history.append(
                {
                    "timestamp": timestamp,
                    "voltage_v": voltage,
                    "current_a": current,
                    "estimated_soc_pct": soc,
                }
            )
            # Keep last 10 minutes at 1 Hz (~600 samples)
            cutoff = timestamp - 600.0
            if len(self.battery_history) > 620:
                self.battery_history = [p for p in self.battery_history if p["timestamp"] >= cutoff]

    def set_task(self, title: str, status: TaskStatus, steps: Optional[List[str]] = None, note: Optional[str] = None) -> None:
        with self._lock:
            self.active_task = ActiveTask(
                id="task-active" if status != TaskStatus.IDLE else None,
                title=title,
                status=status,
                steps=steps or [],
                current_step=0,
                note=note,
            )

    def to_status_response(self, now_monotonic: Optional[float] = None) -> RobotStatusResponse:
        ts_mono = now_monotonic if now_monotonic is not None else time.monotonic()
        with self._lock:
            last_age_ms = (
                round((ts_mono - self.last_command_at) * 1000.0, 1)
                if self.last_command_at is not None
                else None
            )
            moving = abs(self.commanded_linear) > 1e-4 or abs(self.commanded_angular) > 1e-4
            return RobotStatusResponse(
                online=(not self.simulation_mode) and (not self.sim_faults.network_drop),
                simulation_mode=self.simulation_mode,
                mode=self.mode,
                authority=self.authority,
                estop_latched=self.estop_latched,
                estop_reason=self.estop_reason,
                moving=moving,
                commanded_linear=round(self.commanded_linear, 4),
                commanded_angular=round(self.commanded_angular, 4),
                max_speed=self.max_speed,
                obstacle_blocked=self.obstacle_blocked,
                obstacle_distance_cm=self.obstacle_distance_cm,
                watchdog_active=self.watchdog_triggered,
                connection_ok=self.connection_ok and not self.sim_faults.network_drop,
                camera_status=self.camera_status,
                active_task=self.active_task.model_copy(),
                last_command_source=self.last_command_source,
                last_command_age_ms=last_age_ms,
                timestamp=time.time(),
            )
