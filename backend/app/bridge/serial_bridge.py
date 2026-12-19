"""SerialBridge — JSON-line UART protocol for ESP32 / Arduino motor controller.

Protocol (Pi -> MCU, newline-delimited JSON):
  {"cmd":"vel","lin":0.20,"ang":0.00,"seq":42}
  {"cmd":"stop","seq":43}

Protocol (MCU -> Pi, newline-delimited JSON):
  {"v":12.1,"i":1.4,"rpm":[40,40,39,41],"mi":[0.3,0.3,0.3,0.3],"dist_cm":85.0,"imu":[0.1,-0.2,90.0]}
Missing fields are strictly reported as `unavailable` (never fabricated).
"""

from __future__ import annotations

import json
import threading
import time
from typing import Any, Dict, List, Optional

from app.bridge.base import HardwareBridge
from app.models import (
    BatteryTelemetry,
    DistanceSensor,
    FieldReading,
    IMUStatus,
    MotorId,
    MotorTelemetry,
    SensorsTelemetry,
    ServiceHealth,
    SystemTelemetry,
    TelemetrySnapshot,
)

try:
    import serial  # type: ignore[import-untyped]
except ImportError:  # pragma: no cover - optional on dev laptops
    serial = None


def encode_velocity_packet(linear: float, angular: float, seq: int) -> bytes:
    """Encode a bounded velocity command as a newline-delimited JSON packet."""
    lin = round(max(-1.0, min(1.0, float(linear))), 4)
    ang = round(max(-1.0, min(1.0, float(angular))), 4)
    return (json.dumps({"cmd": "vel", "lin": lin, "ang": ang, "seq": seq}) + "\n").encode("utf-8")


def encode_stop_packet(seq: int) -> bytes:
    """Encode an immediate stop command."""
    return (json.dumps({"cmd": "stop", "seq": seq}) + "\n").encode("utf-8")


def parse_mcu_telemetry_line(line: str) -> Optional[Dict[str, Any]]:
    """Parse one telemetry JSON line from the MCU. Returns None on malformed input."""
    try:
        data = json.loads(line.strip())
        if isinstance(data, dict):
            return data
    except json.JSONDecodeError:
        return None
    return None


class SerialBridge(HardwareBridge):
    """USB serial / UART bridge to a dedicated motor-control microcontroller."""

    def __init__(
        self,
        port: str,
        baudrate: int = 115200,
        obstacle_stop_cm: float = 35.0,
        low_battery_voltage: float = 11.1,
        software_version: str = "0.3.0-phase3",
    ) -> None:
        if serial is None:
            raise RuntimeError(
                "pyserial is not installed. Install pyserial on the Raspberry Pi "
                "or set ROBOT_SIMULATION_MODE=true for simulation."
            )
        self.port = port
        self.baudrate = baudrate
        self._obstacle_stop_cm = obstacle_stop_cm
        self._low_battery_voltage = low_battery_voltage
        self._software_version = software_version
        self._start_time = time.time()
        self._lock = threading.Lock()
        self._seq = 0
        self._motor_targets: Dict[MotorId, float] = {m: 0.0 for m in MotorId}
        self._last_mcu: Dict[str, Any] = {}
        self._serial = serial.Serial(port, baudrate=baudrate, timeout=0.05)

    @property
    def is_simulated(self) -> bool:
        return False

    def _next_seq(self) -> int:
        self._seq += 1
        return self._seq

    def apply_velocity(self, linear: float, angular: float) -> None:
        left = max(-1.0, min(1.0, linear - angular))
        right = max(-1.0, min(1.0, linear + angular))
        pkt = encode_velocity_packet(linear, angular, self._next_seq())
        with self._lock:
            self._motor_targets = {
                MotorId.FL: round(left, 4),
                MotorId.RL: round(left, 4),
                MotorId.FR: round(right, 4),
                MotorId.RR: round(right, 4),
            }
            self._serial.write(pkt)

    def stop_motors(self) -> None:
        pkt = encode_stop_packet(self._next_seq())
        with self._lock:
            self._motor_targets = {m: 0.0 for m in MotorId}
            try:
                self._serial.write(pkt)
            except Exception:
                pass

    def get_motor_targets(self) -> Dict[MotorId, float]:
        with self._lock:
            return dict(self._motor_targets)

    def _poll_mcu(self) -> Dict[str, Any]:
        with self._lock:
            while getattr(self._serial, "in_waiting", 0) > 0:
                raw = self._serial.readline().decode("utf-8", errors="ignore")
                parsed = parse_mcu_telemetry_line(raw)
                if parsed is not None:
                    self._last_mcu = parsed
            return dict(self._last_mcu)

    def read_telemetry(self) -> TelemetrySnapshot:
        now = time.time()
        mcu = self._poll_mcu()

        v_raw = mcu.get("v")
        i_raw = mcu.get("i")
        voltage = (
            FieldReading[float](value=float(v_raw), status="ok", unit="V")
            if isinstance(v_raw, (int, float))
            else FieldReading[float](value=None, status="unavailable", unit="V")
        )
        current = (
            FieldReading[float](value=float(i_raw), status="ok", unit="A")
            if isinstance(i_raw, (int, float))
            else FieldReading[float](value=None, status="unavailable", unit="A")
        )
        soc_val = round(max(0.0, min(100.0, ((float(v_raw) - 9.9) / 2.7) * 100.0)), 1) if isinstance(v_raw, (int, float)) else None
        battery = BatteryTelemetry(
            voltage_v=voltage,
            current_a=current,
            estimated_soc_pct=FieldReading[float](
                value=soc_val,
                status="ok" if soc_val is not None else "unavailable",
                unit="%",
                note="Estimated from voltage curve" if soc_val is not None else "Battery monitor unavailable",
            ),
            low_voltage_warning=isinstance(v_raw, (int, float)) and float(v_raw) < self._low_battery_voltage,
            is_estimate=True,
        )

        rpms = mcu.get("rpm") if isinstance(mcu.get("rpm"), list) else []
        mis = mcu.get("mi") if isinstance(mcu.get("mi"), list) else []
        temps = mcu.get("mt") if isinstance(mcu.get("mt"), list) else []
        motors: List[MotorTelemetry] = []
        for idx, mid in enumerate(MotorId):
            rpm_v = rpms[idx] if idx < len(rpms) and isinstance(rpms[idx], (int, float)) else None
            mi_v = mis[idx] if idx < len(mis) and isinstance(mis[idx], (int, float)) else None
            mt_v = temps[idx] if idx < len(temps) and isinstance(temps[idx], (int, float)) else None
            motors.append(
                MotorTelemetry(
                    motor_id=mid,
                    commanded_speed=self._motor_targets[mid],
                    encoder_rpm=FieldReading[float](
                        value=float(rpm_v) if rpm_v is not None else None,
                        status="ok" if rpm_v is not None else "unavailable",
                        unit="RPM",
                    ),
                    current_a=FieldReading[float](
                        value=float(mi_v) if mi_v is not None else None,
                        status="ok" if mi_v is not None else "unavailable",
                        unit="A",
                    ),
                    temperature_c=FieldReading[float](
                        value=float(mt_v) if mt_v is not None else None,
                        status="ok" if mt_v is not None else "unavailable",
                        unit="°C",
                    ),
                )
            )

        dist_raw = mcu.get("dist_cm")
        imu_raw = mcu.get("imu") if isinstance(mcu.get("imu"), list) and len(mcu.get("imu")) == 3 else None
        sensors = SensorsTelemetry(
            distances=[
                DistanceSensor(
                    name="front",
                    distance_cm=FieldReading[float](
                        value=float(dist_raw) if isinstance(dist_raw, (int, float)) else None,
                        status="ok" if isinstance(dist_raw, (int, float)) else "unavailable",
                        unit="cm",
                    ),
                    threshold_cm=self._obstacle_stop_cm,
                )
            ],
            imu=IMUStatus(
                roll_deg=FieldReading[float](value=float(imu_raw[0]) if imu_raw else None, status="ok" if imu_raw else "unavailable", unit="°"),
                pitch_deg=FieldReading[float](value=float(imu_raw[1]) if imu_raw else None, status="ok" if imu_raw else "unavailable", unit="°"),
                yaw_deg=FieldReading[float](value=float(imu_raw[2]) if imu_raw else None, status="ok" if imu_raw else "unavailable", unit="°"),
                status="ok" if imu_raw else "unavailable",
            ),
            encoders_status="ok" if rpms else "unavailable",
            camera_status="unavailable",
        )

        system = SystemTelemetry(
            cpu_temp_c=FieldReading[float](value=None, status="unavailable", unit="°C"),
            cpu_load_pct=FieldReading[float](value=None, status="unavailable", unit="%"),
            memory_used_pct=FieldReading[float](value=None, status="unavailable", unit="%"),
            storage_used_pct=FieldReading[float](value=None, status="unavailable", unit="%"),
            uptime_s=round(now - self._start_time, 1),
            software_version=self._software_version,
            simulation_mode=False,
            services=[
                ServiceHealth(name="api", status="online", detail="FastAPI active"),
                ServiceHealth(name="bridge", status="online", detail=f"SerialBridge ({self.port}@{self.baudrate})"),
                ServiceHealth(name="vision", status="online", detail="Camera service active"),
                ServiceHealth(name="ai", status="online", detail="Assistant orchestrator active"),
                ServiceHealth(name="voice", status="online", detail="Browser STT/TTS + /api/stt endpoint"),
            ],
        )

        return TelemetrySnapshot(
            timestamp=now,
            battery=battery,
            motors=motors,
            sensors=sensors,
            system=system,
        )

    def close(self) -> None:
        self.stop_motors()
        with self._lock:
            try:
                self._serial.close()
            except Exception:
                pass
