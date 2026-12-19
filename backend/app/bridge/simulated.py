"""Hardware-absent bridge: returns honest `unavailable` readings with zero fake sensor data.

Complies strictly with AGENTS.md rule #7:
Never invent sensor values. If a reading does not exist, return `null` and status `"unavailable"`.
"""

from __future__ import annotations

import time
from typing import Dict, List

from app.bridge.base import HardwareBridge
from app.config import Settings
from app.models import (
    BatteryTelemetry,
    DistanceSensor,
    FieldReading,
    IMUStatus,
    MotorId,
    MotorTelemetry,
    SensorsTelemetry,
    ServiceHealth,
    SimFaultsState,
    SystemTelemetry,
    TelemetrySnapshot,
)


class SimulatedBridge(HardwareBridge):
    """Default no-hardware bridge reporting `null` / `unavailable` for all physical sensors."""

    def __init__(self, settings: Settings, faults: SimFaultsState) -> None:
        self._settings = settings
        self._faults = faults
        self._start_time = time.time()
        self._motor_targets: Dict[MotorId, float] = {m: 0.0 for m in MotorId}

    @property
    def is_simulated(self) -> bool:
        return True

    def apply_velocity(self, linear: float, angular: float) -> None:
        left = max(-1.0, min(1.0, linear - angular))
        right = max(-1.0, min(1.0, linear + angular))
        self._motor_targets = {
            MotorId.FL: round(left, 4),
            MotorId.RL: round(left, 4),
            MotorId.FR: round(right, 4),
            MotorId.RR: round(right, 4),
        }

    def stop_motors(self) -> None:
        self.apply_velocity(0.0, 0.0)

    def get_motor_targets(self) -> Dict[MotorId, float]:
        return dict(self._motor_targets)

    def read_telemetry(self) -> TelemetrySnapshot:
        now = time.time()

        motors: List[MotorTelemetry] = [
            MotorTelemetry(
                motor_id=mid,
                commanded_speed=self._motor_targets[mid],
                encoder_rpm=FieldReading[float](
                    value=None,
                    status="unavailable",
                    unit="RPM",
                    note="No encoder hardware connected",
                ),
                current_a=FieldReading[float](
                    value=None,
                    status="unavailable",
                    unit="A",
                    note="No motor current sensor connected",
                ),
                temperature_c=FieldReading[float](
                    value=None,
                    status="unavailable",
                    unit="°C",
                    note="No motor temperature sensor connected",
                ),
                stall_suspected=False,
                overcurrent=False,
                fault_kind="unavailable",
                fault_detail=None,
            )
            for mid in MotorId
        ]

        battery = BatteryTelemetry(
            voltage_v=FieldReading[float](
                value=None,
                status="unavailable",
                unit="V",
                note="No battery voltage sensor connected",
            ),
            current_a=FieldReading[float](
                value=None,
                status="unavailable",
                unit="A",
                note="No battery current sensor connected",
            ),
            estimated_soc_pct=FieldReading[float](
                value=None,
                status="unavailable",
                unit="%",
                note="Cannot estimate without real voltage/current readings",
            ),
            low_voltage_warning=False,
            is_estimate=True,
        )

        # Front distance sensor — no fake value unless physically wired
        front_dist = FieldReading[float](
            value=None,
            status="unavailable",
            unit="cm",
            note="No distance sensor connected",
        )

        imu = IMUStatus(
            roll_deg=FieldReading[float](value=None, status="unavailable", unit="°", note="No IMU connected"),
            pitch_deg=FieldReading[float](value=None, status="unavailable", unit="°", note="No IMU connected"),
            yaw_deg=FieldReading[float](value=None, status="unavailable", unit="°", note="No IMU connected"),
            status="unavailable",
        )

        sensors = SensorsTelemetry(
            distances=[
                DistanceSensor(
                    name="front",
                    distance_cm=front_dist,
                    threshold_cm=self._settings.robot_obstacle_stop_cm,
                )
            ],
            imu=imu,
            encoders_status="unavailable",
            camera_status="unavailable",
        )

        system = SystemTelemetry(
            cpu_temp_c=FieldReading[float](
                value=None,
                status="unavailable",
                unit="°C",
                note="Host CPU thermal sensor unavailable",
            ),
            cpu_load_pct=FieldReading[float](
                value=None,
                status="unavailable",
                unit="%",
                note="No host telemetry collector enabled",
            ),
            memory_used_pct=FieldReading[float](
                value=None,
                status="unavailable",
                unit="%",
                note="No host telemetry collector enabled",
            ),
            storage_used_pct=FieldReading[float](
                value=None,
                status="unavailable",
                unit="%",
                note="No host telemetry collector enabled",
            ),
            uptime_s=round(now - self._start_time, 1),
            software_version=self._settings.robot_app_version,
            simulation_mode=True,
            services=[
                ServiceHealth(name="api", status="online", detail="FastAPI REST server active"),
                ServiceHealth(name="bridge", status="offline", detail="No physical motor controller connected"),
                ServiceHealth(name="vision", status="offline", detail="No physical camera connected"),
                ServiceHealth(
                    name="ai",
                    status="online",
                    detail="Assistant orchestrator active (Gemini if key set, else OfflineRuleBased)",
                ),
                ServiceHealth(name="voice", status="online", detail="Browser Web Speech API + /api/stt hook"),
            ],
        )

        return TelemetrySnapshot(
            timestamp=now,
            battery=battery,
            motors=motors,
            sensors=sensors,
            system=system,
        )
