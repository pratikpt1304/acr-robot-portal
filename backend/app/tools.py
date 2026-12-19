"""Allow-listed robot tools and validators.

The AI/LLM may ONLY invoke tools defined in this module.
Every tool validates inputs and passes motion requests through SafetySupervisor.
"""

from __future__ import annotations

import time
from typing import Any, Callable, Dict, Optional

from pydantic import BaseModel, Field, ValidationError

from app.models import ControlSource, MotorId, TaskStatus, ToolCallResult
from app.safety import SafetySupervisor
from app.state import RobotState


class EmptyArgs(BaseModel):
    pass


class MotorTelemetryArgs(BaseModel):
    motor_id: Optional[MotorId] = None


class CameraDetectionsArgs(BaseModel):
    class_filter: Optional[str] = None


class SetDriveVelocityArgs(BaseModel):
    linear_speed: float = Field(ge=-1.0, le=1.0)
    angular_speed: float = Field(ge=-1.0, le=1.0)
    duration: float = Field(default=0.5, gt=0.0, le=5.0, description="Duration in seconds")


class StopRobotArgs(BaseModel):
    reason: str = Field(default="assistant_stop", min_length=1, max_length=120)


class StartFollowTaskArgs(BaseModel):
    target_id: str = Field(min_length=1, max_length=64)
    max_speed: float = Field(default=0.2, gt=0.0, le=0.5)


ALLOW_LISTED_TOOLS = frozenset(
    {
        "get_robot_status",
        "get_battery_status",
        "get_motor_telemetry",
        "get_camera_detections",
        "set_drive_velocity",
        "stop_robot",
        "start_follow_task",
        "cancel_current_task",
    }
)


class ToolRegistry:
    """Executes only allow-listed tools with strict schema and safety validation."""

    def __init__(self, state: RobotState, safety: SafetySupervisor) -> None:
        self._state = state
        self._safety = safety
        self._handlers: Dict[str, tuple[type[BaseModel], Callable[[Any], ToolCallResult]]] = {
            "get_robot_status": (EmptyArgs, self._get_robot_status),
            "get_battery_status": (EmptyArgs, self._get_battery_status),
            "get_motor_telemetry": (MotorTelemetryArgs, self._get_motor_telemetry),
            "get_camera_detections": (CameraDetectionsArgs, self._get_camera_detections),
            "set_drive_velocity": (SetDriveVelocityArgs, self._set_drive_velocity),
            "stop_robot": (StopRobotArgs, self._stop_robot),
            "start_follow_task": (StartFollowTaskArgs, self._start_follow_task),
            "cancel_current_task": (EmptyArgs, self._cancel_current_task),
        }

    def execute(self, name: str, raw_args: Optional[Dict[str, Any]] = None) -> ToolCallResult:
        ts = time.time()
        args_dict = raw_args or {}
        if name not in ALLOW_LISTED_TOOLS or name not in self._handlers:
            return ToolCallResult(
                tool=name,
                arguments=args_dict,
                approved=False,
                reason=f"Tool '{name}' is not in the allow-list",
                timestamp=ts,
            )

        schema_cls, handler = self._handlers[name]
        try:
            validated = schema_cls.model_validate(args_dict)
        except ValidationError as exc:
            return ToolCallResult(
                tool=name,
                arguments=args_dict,
                approved=False,
                reason=f"Invalid arguments: {exc.errors()[0]['msg']}",
                timestamp=ts,
            )
        return handler(validated)

    def _get_robot_status(self, _args: EmptyArgs) -> ToolCallResult:
        status = self._state.to_status_response()
        return ToolCallResult(
            tool="get_robot_status",
            arguments={},
            approved=True,
            result=status.model_dump(mode="json"),
            timestamp=time.time(),
        )

    def _get_battery_status(self, _args: EmptyArgs) -> ToolCallResult:
        with self._state.lock():
            snap = self._state.latest_telemetry
        if snap is None:
            return ToolCallResult(
                tool="get_battery_status",
                arguments={},
                approved=True,
                result={"status": "unavailable", "voltage_v": None, "current_a": None, "estimated_soc_pct": None},
                timestamp=time.time(),
            )
        return ToolCallResult(
            tool="get_battery_status",
            arguments={},
            approved=True,
            result=snap.battery.model_dump(mode="json"),
            timestamp=time.time(),
        )

    def _get_motor_telemetry(self, args: MotorTelemetryArgs) -> ToolCallResult:
        with self._state.lock():
            snap = self._state.latest_telemetry
        if snap is None:
            return ToolCallResult(
                tool="get_motor_telemetry",
                arguments=args.model_dump(mode="json"),
                approved=True,
                result={"status": "unavailable", "motors": []},
                timestamp=time.time(),
            )
        motors = snap.motors
        if args.motor_id is not None:
            motors = [m for m in motors if m.motor_id == args.motor_id]
        return ToolCallResult(
            tool="get_motor_telemetry",
            arguments=args.model_dump(mode="json"),
            approved=True,
            result=[m.model_dump(mode="json") for m in motors],
            timestamp=time.time(),
        )

    def _get_camera_detections(self, args: CameraDetectionsArgs) -> ToolCallResult:
        with self._state.lock():
            det = self._state.latest_detections
        if det is None or det.camera_status != "ok":
            return ToolCallResult(
                tool="get_camera_detections",
                arguments=args.model_dump(mode="json"),
                approved=True,
                result={"camera_status": "unavailable", "detections": []},
                timestamp=time.time(),
            )
        items = det.detections
        if args.class_filter:
            filt = args.class_filter.lower()
            items = [d for d in items if d.class_name.lower() == filt]
        return ToolCallResult(
            tool="get_camera_detections",
            arguments=args.model_dump(mode="json"),
            approved=True,
            result={
                "camera_status": det.camera_status,
                "fps": det.fps,
                "detections": [d.model_dump(mode="json") for d in items],
                "note": "Camera detections do not measure physical distance.",
            },
            timestamp=time.time(),
        )

    def _set_drive_velocity(self, args: SetDriveVelocityArgs) -> ToolCallResult:
        duration_ms = int(round(args.duration * 1000))
        decision = self._safety.request_velocity(
            linear=args.linear_speed,
            angular=args.angular_speed,
            duration_ms=duration_ms,
            source=ControlSource.VOICE_AI,
        )
        return ToolCallResult(
            tool="set_drive_velocity",
            arguments=args.model_dump(mode="json"),
            approved=decision.approved,
            reason=decision.reason,
            result={
                "executed_linear": decision.linear,
                "executed_angular": decision.angular,
                "duration_ms": decision.duration_ms,
            }
            if decision.approved
            else None,
            timestamp=time.time(),
        )

    def _stop_robot(self, args: StopRobotArgs) -> ToolCallResult:
        self._safety.stop(reason=args.reason, source=ControlSource.SAFETY)
        return ToolCallResult(
            tool="stop_robot",
            arguments=args.model_dump(mode="json"),
            approved=True,
            result={"stopped": True, "reason": args.reason},
            timestamp=time.time(),
        )

    def _start_follow_task(self, args: StartFollowTaskArgs) -> ToolCallResult:
        with self._state.lock():
            if self._state.estop_latched:
                return ToolCallResult(
                    tool="start_follow_task",
                    arguments=args.model_dump(mode="json"),
                    approved=False,
                    reason="E-stop is latched. Reset E-stop before starting follow task.",
                    timestamp=time.time(),
                )
            if self._state.mode.value != "autonomy":
                return ToolCallResult(
                    tool="start_follow_task",
                    arguments=args.model_dump(mode="json"),
                    approved=False,
                    reason="Supervised follow requires 'autonomy' mode.",
                    timestamp=time.time(),
                )
            det = self._state.latest_detections
            if det is None or det.camera_status != "ok":
                return ToolCallResult(
                    tool="start_follow_task",
                    arguments=args.model_dump(mode="json"),
                    approved=False,
                    reason="Camera unavailable — cannot start supervised follow safely.",
                    timestamp=time.time(),
                )
            target_visible = any(d.track_id == args.target_id for d in det.detections)
            if not target_visible:
                return ToolCallResult(
                    tool="start_follow_task",
                    arguments=args.model_dump(mode="json"),
                    approved=False,
                    reason=f"Target '{args.target_id}' is not currently visible in the camera feed.",
                    timestamp=time.time(),
                )
            if self._state.obstacle_blocked:
                return ToolCallResult(
                    tool="start_follow_task",
                    arguments=args.model_dump(mode="json"),
                    approved=False,
                    reason="Obstacle interlock active — supervised follow blocked.",
                    timestamp=time.time(),
                )

        self._state.set_task(
            title=f"Supervised follow: {args.target_id}",
            status=TaskStatus.RUNNING,
            steps=[
                f"Lock target {args.target_id}",
                f"Cap speed at {min(args.max_speed, self._state.max_speed):.2f}",
                "Stop immediately if target or camera is lost",
            ],
            note="Supervised follow armed (safety interlocks active).",
        )
        return ToolCallResult(
            tool="start_follow_task",
            arguments=args.model_dump(mode="json"),
            approved=True,
            result={
                "following": args.target_id,
                "max_speed": min(args.max_speed, self._state.max_speed),
            },
            timestamp=time.time(),
        )

    def _cancel_current_task(self, _args: EmptyArgs) -> ToolCallResult:
        self._state.set_task(title="No active task", status=TaskStatus.IDLE, steps=[], note="Cancelled")
        self._safety.stop(reason="task_cancelled", source=ControlSource.SAFETY)
        return ToolCallResult(
            tool="cancel_current_task",
            arguments={},
            approved=True,
            result={"cancelled": True},
            timestamp=time.time(),
        )
