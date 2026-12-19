"""Pydantic v2 schemas for telemetry, control, safety, and API contracts."""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, Generic, List, Literal, Optional, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")

SensorStatus = Literal["ok", "stale", "unavailable", "fault"]
FaultKind = Literal["none", "measured_fault", "suspected_anomaly", "unavailable"]


class FieldReading(BaseModel, Generic[T]):
    """Every telemetry value explicitly reports availability and health."""

    value: Optional[T] = None
    status: SensorStatus = "ok"
    unit: Optional[str] = None
    note: Optional[str] = None


class RobotMode(str, Enum):
    MANUAL = "manual"
    VOICE = "voice"
    AUTONOMY = "autonomy"


class ControlSource(str, Enum):
    NONE = "none"
    MANUAL_UI = "manual_ui"
    VOICE_AI = "voice_ai"
    AUTONOMY = "autonomy"
    SAFETY = "safety"


class TaskStatus(str, Enum):
    IDLE = "idle"
    RUNNING = "running"
    PAUSED = "paused"
    DONE = "done"
    FAILED = "failed"


class MotorId(str, Enum):
    FL = "FL"
    FR = "FR"
    RL = "RL"
    RR = "RR"


class MotorTelemetry(BaseModel):
    motor_id: MotorId
    commanded_speed: float = 0.0  # -1..1
    encoder_rpm: FieldReading[float]
    current_a: FieldReading[float]
    temperature_c: FieldReading[float]
    stall_suspected: bool = False
    overcurrent: bool = False
    fault_kind: FaultKind = "none"
    fault_detail: Optional[str] = None


class BatteryTelemetry(BaseModel):
    voltage_v: FieldReading[float]
    current_a: FieldReading[float]
    estimated_soc_pct: FieldReading[float]
    low_voltage_warning: bool = False
    is_estimate: bool = True


class DistanceSensor(BaseModel):
    name: str
    distance_cm: FieldReading[float]
    threshold_cm: float


class IMUStatus(BaseModel):
    roll_deg: FieldReading[float]
    pitch_deg: FieldReading[float]
    yaw_deg: FieldReading[float]
    status: SensorStatus = "ok"


class SensorsTelemetry(BaseModel):
    distances: List[DistanceSensor]
    imu: IMUStatus
    encoders_status: SensorStatus = "ok"
    camera_status: SensorStatus = "ok"


class ServiceHealth(BaseModel):
    name: str
    status: Literal["online", "degraded", "offline", "stub"]
    detail: str


class SystemTelemetry(BaseModel):
    cpu_temp_c: FieldReading[float]
    cpu_load_pct: FieldReading[float]
    memory_used_pct: FieldReading[float]
    storage_used_pct: FieldReading[float]
    uptime_s: float
    software_version: str
    simulation_mode: bool
    services: List[ServiceHealth]


class TelemetrySnapshot(BaseModel):
    timestamp: float
    battery: BatteryTelemetry
    motors: List[MotorTelemetry]
    sensors: SensorsTelemetry
    system: SystemTelemetry


class Detection(BaseModel):
    class_name: str
    confidence: float
    bbox: List[float] = Field(description="[x, y, w, h] normalized 0..1")
    track_id: Optional[str] = None


class DetectionsPayload(BaseModel):
    timestamp: float
    camera_status: SensorStatus
    fps: float
    detections: List[Detection] = Field(default_factory=list)


class ActiveTask(BaseModel):
    id: Optional[str] = None
    title: str = "No active task"
    status: TaskStatus = TaskStatus.IDLE
    steps: List[str] = Field(default_factory=list)
    current_step: int = 0
    note: Optional[str] = None


class RobotStatusResponse(BaseModel):
    online: bool
    simulation_mode: bool
    mode: RobotMode
    authority: ControlSource
    estop_latched: bool
    estop_reason: Optional[str] = None
    moving: bool
    commanded_linear: float
    commanded_angular: float
    max_speed: float
    obstacle_blocked: bool
    obstacle_distance_cm: Optional[float] = None
    watchdog_active: bool
    connection_ok: bool
    camera_status: SensorStatus
    active_task: ActiveTask
    last_command_source: ControlSource
    last_command_age_ms: Optional[float] = None
    timestamp: float


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    expires_in_seconds: int


class DriveRequest(BaseModel):
    linear: float = Field(ge=-1.0, le=1.0)
    angular: float = Field(ge=-1.0, le=1.0)
    duration_ms: int = Field(default=500, ge=50, le=5000)


class StopRequest(BaseModel):
    reason: str = "user_stop"


class EStopRequest(BaseModel):
    reason: str = "software_estop"


class EStopResetRequest(BaseModel):
    confirmed: bool = False


class ModeRequest(BaseModel):
    mode: RobotMode


class AssistantMessageRequest(BaseModel):
    text: str


class SimFaultsUpdate(BaseModel):
    obstacle_distance_cm: Optional[float] = Field(default=None, ge=5.0, le=300.0)
    camera_lost: Optional[bool] = None
    battery_sensor_lost: Optional[bool] = None
    distance_sensor_lost: Optional[bool] = None
    imu_sensor_lost: Optional[bool] = None
    network_drop: Optional[bool] = None
    motor_stall_id: Optional[Optional[MotorId]] = None
    motor_temp_available: Optional[bool] = None


class SimFaultsState(BaseModel):
    obstacle_distance_cm: Optional[float] = None
    camera_lost: bool = True
    battery_sensor_lost: bool = True
    distance_sensor_lost: bool = True
    imu_sensor_lost: bool = True
    network_drop: bool = False
    motor_stall_id: Optional[MotorId] = None
    motor_temp_available: bool = False


class EventRecord(BaseModel):
    id: int
    timestamp: float
    level: Literal["info", "warning", "error", "safety"]
    category: str
    message: str
    details: Dict[str, Any] = Field(default_factory=dict)


class ToolCallResult(BaseModel):
    tool: str
    arguments: Dict[str, Any]
    approved: bool
    reason: Optional[str] = None
    result: Any = None
    timestamp: float
