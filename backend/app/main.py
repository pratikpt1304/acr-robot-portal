"""FastAPI entrypoint for the AI-Powered Intelligent Robotic Vehicle web portal."""

from __future__ import annotations

import asyncio
import time
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from app.assistant import AssistantOrchestrator
from app.auth import create_access_token, decode_token, require_auth, require_media_auth, verify_credentials
from app.bridge.base import HardwareBridge
from app.bridge.serial_bridge import SerialBridge
from app.bridge.simulated import SimulatedBridge
from app.config import Settings, get_settings
from app.models import (
    AssistantMessageRequest,
    ControlSource,
    DriveRequest,
    EStopRequest,
    EStopResetRequest,
    EventRecord,
    LoginRequest,
    LoginResponse,
    ModeRequest,
    RobotStatusResponse,
    SimFaultsState,
    SimFaultsUpdate,
    StopRequest,
)
from app.planner import TaskPlanner
from app.safety import SafetySupervisor
from app.state import RobotState
from app.store import TelemetryStore
from app.tools import ToolRegistry
from app.vision.service import VisionService
from app.ws import WebSocketHub


class AppRuntime:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.state = RobotState(settings)
        self.store = TelemetryStore(settings.db_path)
        if settings.robot_simulation_mode:
            self.bridge: HardwareBridge = SimulatedBridge(settings, self.state.sim_faults)
        else:
            self.bridge = SerialBridge(settings.robot_serial_port, settings.robot_serial_baudrate)
        self.safety = SafetySupervisor(settings, self.state, self.bridge, self.store)
        self.tools = ToolRegistry(self.state, self.safety)
        self.planner = TaskPlanner(self.state)
        self.assistant = AssistantOrchestrator(settings, self.state, self.tools, self.planner)
        self.vision = VisionService(self.state.sim_faults)
        self.ws_hub = WebSocketHub()
        self._loop_task: Optional[asyncio.Task[None]] = None
        self._running = False

        # Prime initial snapshot immediately so API calls before first tick have valid data
        snap = self.bridge.read_telemetry()
        det = self.vision.get_detections()
        self.state.latest_telemetry = snap
        self.state.latest_detections = det
        self.state.camera_status = det.camera_status
        self.state.record_battery_point(
            snap.timestamp,
            snap.battery.voltage_v.value,
            snap.battery.current_a.value,
            snap.battery.estimated_soc_pct.value,
        )
        self.store.record_event(
            "info",
            "system",
            f"Portal started ({settings.robot_app_version}, simulation={settings.robot_simulation_mode})",
        )

    async def start_background_loop(self) -> None:
        self._running = True
        self._loop_task = asyncio.create_task(self._control_and_telemetry_loop())

    async def stop_background_loop(self) -> None:
        self._running = False
        if self._loop_task is not None:
            self._loop_task.cancel()
            try:
                await self._loop_task
            except asyncio.CancelledError:
                pass
        self.bridge.stop_motors()
        self.bridge.close()
        self.store.close()

    async def _control_and_telemetry_loop(self) -> None:
        tick = 0
        while self._running:
            try:
                # 1. Read hardware/simulated telemetry & detections
                snap = self.bridge.read_telemetry()
                det = self.vision.get_detections()
                with self.state.lock():
                    self.state.latest_telemetry = snap
                    self.state.latest_detections = det
                    self.state.camera_status = det.camera_status

                # 2. Enforce watchdog, obstacle interlock, and camera-loss task pause at 20 Hz
                safety_msg = self.safety.check_watchdog_and_interlocks()
                if safety_msg is not None:
                    await self.ws_hub.broadcast(
                        "safety_event",
                        {"message": safety_msg, "timestamp": time.time()},
                    )

                paused_task = self.planner.pause_if_camera_lost(det.camera_status)
                if paused_task is not None:
                    self.store.record_event("warning", "vision", "Camera unavailable — active vision task paused")
                    await self.ws_hub.broadcast("task_progress", paused_task.model_dump(mode="json"))

                # 3. Record battery history & broadcast telemetry at ~2 Hz
                if tick % 10 == 0:
                    self.state.record_battery_point(
                        snap.timestamp,
                        snap.battery.voltage_v.value,
                        snap.battery.current_a.value,
                        snap.battery.estimated_soc_pct.value,
                    )
                    if self.ws_hub.client_count > 0:
                        await self.ws_hub.broadcast("telemetry", snap.model_dump(mode="json"))
                        await self.ws_hub.broadcast(
                            "robot_state",
                            self.state.to_status_response().model_dump(mode="json"),
                        )
                        await self.ws_hub.broadcast("detections", det.model_dump(mode="json"))

                tick += 1
            except Exception as exc:
                self.store.record_event("error", "system", f"Control loop error: {exc}")
            await asyncio.sleep(0.05)


def create_app(settings_override: Optional[Settings] = None) -> FastAPI:
    settings = settings_override or get_settings()
    runtime = AppRuntime(settings)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        await runtime.start_background_loop()
        try:
            yield
        finally:
            await runtime.stop_background_loop()

    app = FastAPI(
        title=settings.robot_app_name,
        version=settings.robot_app_version,
        lifespan=lifespan,
    )
    app.state.runtime = runtime

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # --- Public Auth ---
    @app.post("/api/auth/login", response_model=LoginResponse)
    async def login(body: LoginRequest) -> LoginResponse:
        if not verify_credentials(body.username, body.password, settings):
            runtime.store.record_event("warning", "auth", f"Failed login attempt for user '{body.username}'")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid username or password",
            )
        token, expires_in = create_access_token(body.username, settings)
        runtime.store.record_event("info", "auth", f"User '{body.username}' logged in")
        return LoginResponse(
            access_token=token,
            username=body.username,
            expires_in_seconds=expires_in,
        )

    # --- Status & Health (auth required) ---
    @app.get("/api/health")
    async def health(_user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
        return {
            "status": "ok",
            "version": settings.robot_app_version,
            "simulation_mode": settings.robot_simulation_mode,
            "timestamp": time.time(),
        }

    @app.get("/api/status", response_model=RobotStatusResponse)
    async def get_status(_user: Dict[str, Any] = Depends(require_auth)) -> RobotStatusResponse:
        return runtime.state.to_status_response()

    # --- Motion Control & Safety ---
    @app.post("/api/drive")
    async def drive(
        body: DriveRequest,
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> Dict[str, Any]:
        decision = runtime.safety.request_velocity(
            linear=body.linear,
            angular=body.angular,
            duration_ms=body.duration_ms,
            source=ControlSource.MANUAL_UI,
        )
        robot_status = runtime.state.to_status_response().model_dump(mode="json")
        await runtime.ws_hub.broadcast("robot_state", robot_status)
        if not decision.approved:
            await runtime.ws_hub.broadcast(
                "safety_event",
                {"message": decision.reason, "timestamp": time.time()},
            )
            return {
                "approved": False,
                "reason": decision.reason,
                "state": robot_status,
            }
        return {
            "approved": True,
            "executed": {
                "linear": decision.linear,
                "angular": decision.angular,
                "duration_ms": decision.duration_ms,
            },
            "state": robot_status,
        }

    @app.post("/api/stop")
    async def stop_robot(
        body: StopRequest = StopRequest(),
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> Dict[str, Any]:
        runtime.safety.stop(reason=body.reason, source=ControlSource.MANUAL_UI)
        robot_status = runtime.state.to_status_response().model_dump(mode="json")
        await runtime.ws_hub.broadcast("robot_state", robot_status)
        return {"stopped": True, "state": robot_status}

    @app.post("/api/estop")
    async def estop(
        body: EStopRequest = EStopRequest(),
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> Dict[str, Any]:
        runtime.safety.trigger_estop(reason=body.reason)
        robot_status = runtime.state.to_status_response().model_dump(mode="json")
        await runtime.ws_hub.broadcast("estop", {"latched": True, "reason": body.reason, "timestamp": time.time()})
        await runtime.ws_hub.broadcast("robot_state", robot_status)
        return {"estop_latched": True, "reason": body.reason, "state": robot_status}

    @app.post("/api/estop/reset")
    async def estop_reset(
        body: EStopResetRequest,
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> Dict[str, Any]:
        ok = runtime.safety.reset_estop(confirmed=body.confirmed)
        if not ok:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Deliberate confirmation is required to reset E-stop",
            )
        robot_status = runtime.state.to_status_response().model_dump(mode="json")
        await runtime.ws_hub.broadcast("estop", {"latched": False, "reason": None, "timestamp": time.time()})
        await runtime.ws_hub.broadcast("robot_state", robot_status)
        return {"estop_latched": False, "state": robot_status}

    @app.post("/api/mode")
    async def set_mode(
        body: ModeRequest,
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> Dict[str, Any]:
        runtime.safety.set_mode(body.mode)
        robot_status = runtime.state.to_status_response().model_dump(mode="json")
        await runtime.ws_hub.broadcast("robot_state", robot_status)
        return {"mode": body.mode.value, "state": robot_status}

    # --- Telemetry ---
    @app.get("/api/telemetry/battery")
    async def telemetry_battery(_user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
        with runtime.state.lock():
            snap = runtime.state.latest_telemetry
            history = list(runtime.state.battery_history)
        if snap is None:
            raise HTTPException(status_code=503, detail="Telemetry unavailable")
        return {
            "current": snap.battery.model_dump(mode="json"),
            "history": history,
        }

    @app.get("/api/telemetry/motors")
    async def telemetry_motors(_user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
        with runtime.state.lock():
            snap = runtime.state.latest_telemetry
        if snap is None:
            raise HTTPException(status_code=503, detail="Telemetry unavailable")
        return {
            "timestamp": snap.timestamp,
            "motors": [m.model_dump(mode="json") for m in snap.motors],
        }

    @app.get("/api/telemetry/sensors")
    async def telemetry_sensors(_user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
        with runtime.state.lock():
            snap = runtime.state.latest_telemetry
        if snap is None:
            raise HTTPException(status_code=503, detail="Telemetry unavailable")
        return {
            "timestamp": snap.timestamp,
            "sensors": snap.sensors.model_dump(mode="json"),
        }

    @app.get("/api/telemetry/system")
    async def telemetry_system(_user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
        with runtime.state.lock():
            snap = runtime.state.latest_telemetry
        if snap is None:
            raise HTTPException(status_code=503, detail="Telemetry unavailable")
        return {
            "timestamp": snap.timestamp,
            "system": snap.system.model_dump(mode="json"),
        }

    @app.get("/api/detections")
    async def detections(_user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
        with runtime.state.lock():
            det = runtime.state.latest_detections
        if det is None:
            return {"camera_status": "unavailable", "fps": 0.0, "detections": [], "timestamp": time.time()}
        return det.model_dump(mode="json")

    # --- AI Assistant & Task Planner (Phase 2) ---
    @app.get("/api/assistant/history")
    async def assistant_history(_user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
        return {
            "provider": runtime.assistant.provider_name,
            "messages": runtime.assistant.get_history(),
            "task": runtime.state.active_task.model_dump(mode="json"),
        }

    @app.post("/api/assistant/message")
    async def assistant_message(
        body: AssistantMessageRequest,
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> Dict[str, Any]:
        await runtime.ws_hub.broadcast("assistant_state", {"state": "thinking", "provider": runtime.assistant.provider_name})
        await runtime.ws_hub.broadcast(
            "assistant_message",
            {"role": "user", "text": body.text, "timestamp": time.time()},
        )
        res = await runtime.assistant.process_user_message(body.text)

        for tc in res.tool_calls:
            payload = tc.model_dump(mode="json")
            runtime.store.record_event(
                "info" if tc.approved else "safety",
                "assistant_tool",
                f"{tc.tool} {'approved' if tc.approved else 'rejected'}" + (f": {tc.reason}" if tc.reason else ""),
                {"tool": tc.tool, "approved": tc.approved},
            )
            await runtime.ws_hub.broadcast("tool_call", payload)

        await runtime.ws_hub.broadcast(
            "task_progress",
            runtime.state.active_task.model_dump(mode="json"),
        )
        await runtime.ws_hub.broadcast(
            "assistant_message",
            {
                "role": "assistant",
                "text": res.reply,
                "provider": res.provider,
                "needs_clarification": res.needs_clarification,
                "tool_calls": [tc.model_dump(mode="json") for tc in res.tool_calls],
                "timestamp": time.time(),
            },
        )
        await runtime.ws_hub.broadcast("assistant_state", {"state": "idle", "provider": res.provider})
        await runtime.ws_hub.broadcast("robot_state", runtime.state.to_status_response().model_dump(mode="json"))

        return {
            "reply": res.reply,
            "provider": res.provider,
            "needs_clarification": res.needs_clarification,
            "tool_calls": [tc.model_dump(mode="json") for tc in res.tool_calls],
            "task": runtime.state.active_task.model_dump(mode="json"),
        }

    @app.post("/api/assistant/cancel")
    async def assistant_cancel(_user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
        res = runtime.assistant.cancel_task()
        await runtime.ws_hub.broadcast("tool_call", res.model_dump(mode="json"))
        await runtime.ws_hub.broadcast("task_progress", runtime.state.active_task.model_dump(mode="json"))
        await runtime.ws_hub.broadcast("robot_state", runtime.state.to_status_response().model_dump(mode="json"))
        return {
            "cancelled": True,
            "tool_call": res.model_dump(mode="json"),
            "task": runtime.state.active_task.model_dump(mode="json"),
        }

    @app.post("/api/stt")
    async def speech_to_text(
        request: Request,
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> Dict[str, Any]:
        """Speech-to-text endpoint hook.

        On Raspberry Pi, plug in faster-whisper / Vosk to transcribe uploaded audio bytes.
        In browser environments, Web Speech API handles real-time push-to-talk directly.
        """
        content_type = request.headers.get("content-type", "")
        if "application/json" in content_type:
            body = await request.json()
            transcript = str(body.get("transcript", "")).strip()
            return {"text": transcript, "engine": "browser-webspeech"}
        raw = await request.body()
        return {
            "text": "",
            "bytes_received": len(raw),
            "engine": "stt-stub",
            "note": "Server-side faster-whisper transcription is optional on Raspberry Pi. Browser Web Speech API is active.",
        }

    # --- Events & Logs ---
    @app.get("/api/events", response_model=List[EventRecord])
    async def get_events(
        limit: int = Query(default=20, ge=1, le=200),
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> List[EventRecord]:
        return runtime.store.get_events(limit=limit)

    @app.get("/api/logs", response_model=List[EventRecord])
    async def get_logs(
        level: Optional[str] = Query(default=None),
        limit: int = Query(default=100, ge=1, le=500),
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> List[EventRecord]:
        return runtime.store.get_events(limit=limit, level=level)

    # --- Simulation Fault Injection Controls ---
    @app.get("/api/sim/faults", response_model=SimFaultsState)
    async def get_sim_faults(_user: Dict[str, Any] = Depends(require_auth)) -> SimFaultsState:
        return runtime.state.sim_faults.model_copy()

    @app.post("/api/sim/faults", response_model=SimFaultsState)
    async def update_sim_faults(
        body: SimFaultsUpdate,
        _user: Dict[str, Any] = Depends(require_auth),
    ) -> SimFaultsState:
        if not settings.robot_simulation_mode:
            raise HTTPException(status_code=400, detail="Simulation controls are disabled outside simulation mode")
        updates = body.model_dump(exclude_unset=True)
        for key, value in updates.items():
            setattr(runtime.state.sim_faults, key, value)
        runtime.store.record_event("info", "sim", "Simulation fault parameters updated", updates)
        snap = runtime.bridge.read_telemetry()
        det = runtime.vision.get_detections()
        with runtime.state.lock():
            runtime.state.latest_telemetry = snap
            runtime.state.latest_detections = det
            runtime.state.camera_status = det.camera_status
        await runtime.ws_hub.broadcast("telemetry", snap.model_dump(mode="json"))
        await runtime.ws_hub.broadcast("detections", det.model_dump(mode="json"))
        return runtime.state.sim_faults.model_copy()

    # --- MJPEG Video Stream (stubbed test pattern in Phase 1) ---
    @app.get("/video")
    async def video_stream(_user: Dict[str, Any] = Depends(require_media_auth)) -> StreamingResponse:
        async def generate():
            while True:
                det = runtime.vision.get_detections()
                frame = runtime.vision.render_jpeg_frame(det)
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    b"Content-Length: " + str(len(frame)).encode("ascii") + b"\r\n\r\n"
                    + frame
                    + b"\r\n"
                )
                await asyncio.sleep(0.12)

        return StreamingResponse(
            generate(),
            media_type="multipart/x-mixed-replace; boundary=frame",
        )

    # --- Authenticated WebSocket Hub ---
    @app.websocket("/ws")
    async def websocket_endpoint(ws: WebSocket, token: Optional[str] = Query(default=None)) -> None:
        if not token:
            await ws.close(code=4401)
            return
        try:
            decode_token(token, settings)
        except HTTPException:
            await ws.close(code=4401)
            return

        await runtime.ws_hub.connect(ws)
        try:
            # Send initial state immediately upon connect
            await ws.send_json(
                {
                    "type": "robot_state",
                    "data": runtime.state.to_status_response().model_dump(mode="json"),
                }
            )
            if runtime.state.latest_telemetry is not None:
                await ws.send_json(
                    {
                        "type": "telemetry",
                        "data": runtime.state.latest_telemetry.model_dump(mode="json"),
                    }
                )
            if runtime.state.latest_detections is not None:
                await ws.send_json(
                    {
                        "type": "detections",
                        "data": runtime.state.latest_detections.model_dump(mode="json"),
                    }
                )

            while True:
                msg = await ws.receive_json()
                mtype = msg.get("type")
                if mtype == "heartbeat":
                    runtime.state.record_heartbeat()
                elif mtype == "ping":
                    await ws.send_json({"type": "pong", "ts": msg.get("ts")})
        except WebSocketDisconnect:
            pass
        finally:
            await runtime.ws_hub.disconnect(ws)

    # --- Optional production static frontend serving (Raspberry Pi deployment) ---
    from pathlib import Path

    dist_dir = Path(__file__).resolve().parents[2] / "frontend" / "dist"
    if dist_dir.exists() and (dist_dir / "index.html").exists():
        assets_dir = dist_dir / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}")
        async def serve_spa(full_path: str):
            candidate = dist_dir / full_path
            if full_path and candidate.exists() and candidate.is_file():
                return FileResponse(str(candidate))
            return FileResponse(str(dist_dir / "index.html"))
    else:
        from fastapi.responses import HTMLResponse

        @app.get("/", response_class=HTMLResponse)
        async def dev_landing():
            return (
                "<!doctype html><html><head><meta charset='utf-8'>"
                "<title>ACR Robot Portal API</title>"
                "<style>body{background:#070a0f;color:#e2e8f0;font-family:system-ui,sans-serif;"
                "display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;}"
                ".card{background:#0d121a;border:1px solid #1e293b;border-radius:12px;padding:28px;max-width:460px;}"
                "a{color:#22d3ee;text-decoration:none;font-weight:600;}a:hover{text-decoration:underline;}"
                "code{background:#131b26;padding:2px 6px;border-radius:4px;font-size:13px;}</style></head>"
                "<body><div class='card'>"
                "<h1 style='margin-top:0;font-size:20px;'>ACR Robot Control Portal API</h1>"
                "<p style='color:#94a3b8;font-size:14px;'>The FastAPI backend is running in "
                "<strong>simulation mode</strong>. The built React bundle (<code>frontend/dist</code>) "
                "was not found, so the API landing page is shown.</p>"
                "<ul style='font-size:14px;line-height:1.9;padding-left:18px;'>"
                "<li><a href='/docs'>Open Interactive API Docs (/docs)</a></li>"
                "<li>Login: <code>admin</code> / <code>robot-dev-2026</code> via <code>POST /api/auth/login</code></li>"
                "<li>Frontend dev server: <code>cd frontend &amp;&amp; npm run dev</code></li>"
                "</ul></div></body></html>"
            )

    return app


app = create_app()
