export type SensorStatus = 'ok' | 'stale' | 'unavailable' | 'fault';
export type FaultKind = 'none' | 'measured_fault' | 'suspected_anomaly' | 'unavailable';
export type RobotMode = 'manual' | 'voice' | 'autonomy';
export type ControlSource = 'none' | 'manual_ui' | 'voice_ai' | 'autonomy' | 'safety';
export type MotorId = 'FL' | 'FR' | 'RL' | 'RR';

export interface FieldReading<T> {
  value: T | null;
  status: SensorStatus;
  unit?: string | null;
  note?: string | null;
}

export interface MotorTelemetry {
  motor_id: MotorId;
  commanded_speed: number;
  encoder_rpm: FieldReading<number>;
  current_a: FieldReading<number>;
  temperature_c: FieldReading<number>;
  stall_suspected: boolean;
  overcurrent: boolean;
  fault_kind: FaultKind;
  fault_detail: string | null;
}

export interface BatteryTelemetry {
  voltage_v: FieldReading<number>;
  current_a: FieldReading<number>;
  estimated_soc_pct: FieldReading<number>;
  low_voltage_warning: boolean;
  is_estimate: boolean;
}

export interface DistanceSensor {
  name: string;
  distance_cm: FieldReading<number>;
  threshold_cm: number;
}

export interface IMUStatus {
  roll_deg: FieldReading<number>;
  pitch_deg: FieldReading<number>;
  yaw_deg: FieldReading<number>;
  status: SensorStatus;
}

export interface SensorsTelemetry {
  distances: DistanceSensor[];
  imu: IMUStatus;
  encoders_status: SensorStatus;
  camera_status: SensorStatus;
}

export interface ServiceHealth {
  name: string;
  status: 'online' | 'degraded' | 'offline' | 'stub';
  detail: string;
}

export interface SystemTelemetry {
  cpu_temp_c: FieldReading<number>;
  cpu_load_pct: FieldReading<number>;
  memory_used_pct: FieldReading<number>;
  storage_used_pct: FieldReading<number>;
  uptime_s: number;
  software_version: string;
  simulation_mode: boolean;
  services: ServiceHealth[];
}

export interface TelemetrySnapshot {
  timestamp: number;
  battery: BatteryTelemetry;
  motors: MotorTelemetry[];
  sensors: SensorsTelemetry;
  system: SystemTelemetry;
}

export interface Detection {
  class_name: string;
  confidence: number;
  bbox: [number, number, number, number];
  track_id?: string | null;
}

export interface DetectionsPayload {
  timestamp: number;
  camera_status: SensorStatus;
  fps: number;
  detections: Detection[];
}

export interface ActiveTask {
  id: string | null;
  title: string;
  status: 'idle' | 'running' | 'paused' | 'done' | 'failed';
  steps: string[];
  current_step: number;
  note?: string | null;
}

export interface RobotStatus {
  online: boolean;
  simulation_mode: boolean;
  mode: RobotMode;
  authority: ControlSource;
  estop_latched: boolean;
  estop_reason: string | null;
  moving: boolean;
  commanded_linear: number;
  commanded_angular: number;
  max_speed: number;
  obstacle_blocked: boolean;
  obstacle_distance_cm: number | null;
  watchdog_active: boolean;
  connection_ok: boolean;
  camera_status: SensorStatus;
  active_task: ActiveTask;
  last_command_source: ControlSource;
  last_command_age_ms: number | null;
  timestamp: number;
}

export interface EventRecord {
  id: number;
  timestamp: number;
  level: 'info' | 'warning' | 'error' | 'safety';
  category: string;
  message: string;
  details: Record<string, unknown>;
}

export interface BatteryHistoryPoint {
  timestamp: number;
  voltage_v: number | null;
  current_a: number | null;
  estimated_soc_pct: number | null;
}

export interface SimFaultsState {
  obstacle_distance_cm: number | null;
  camera_lost: boolean;
  battery_sensor_lost: boolean;
  distance_sensor_lost: boolean;
  imu_sensor_lost: boolean;
  network_drop: boolean;
  motor_stall_id: MotorId | null;
  motor_temp_available: boolean;
}

export interface ToolCallRecord {
  tool: string;
  arguments: Record<string, unknown>;
  approved: boolean;
  reason?: string | null;
  result?: unknown;
  timestamp: number;
}

export interface AssistantMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  provider?: string;
  needs_clarification?: boolean;
  tool_calls?: ToolCallRecord[];
}
