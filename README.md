# AI-Powered Intelligent Robotic Vehicle — Web Portal

Local-network control and monitoring portal for a four-wheel mobile robot (Raspberry Pi 5 target). Runs fully in **simulation mode** on a laptop with no hardware and no internet/LLM key required.

## Safety Architecture
- All motion commands pass through `backend/app/safety.py` (`SafetySupervisor`).
- Software **E-STOP** latches and blocks all movement until deliberately reset.
- **Watchdog** stops the robot automatically after `500 ms` without renewal/heartbeat.
- **Obstacle interlock** blocks forward motion independently of the user/AI when front distance `< 35 cm`.
- Every telemetry field carries `{ value | null, status: "ok" | "stale" | "unavailable" | "fault" }`.
- Estimated battery state of charge is always labelled **estimated**.
- All REST endpoints (except `POST /api/auth/login`), `/video`, and `/ws` require a valid JWT.

## Quick Start

### 1. Environment (optional)
Copy `.env.example` to `.env` if you want to override defaults.
- Default dev username: `admin`
- Default dev password: `robot-dev-2026`
- Optional: set `GEMINI_API_KEY` for cloud Gemini tool-calling (otherwise uses `OfflineRuleBasedClient`).

### 2. Backend (FastAPI + WebSocket + Simulator / SerialBridge)
```powershell
cd backend
uv venv --python 3.12
uv pip install --link-mode=copy -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Run tests:
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### 3. Frontend (React + TypeScript + Vite)
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and sign in.

## Raspberry Pi 5 Deployment
1. Build frontend on the Pi (`cd frontend && npm run build`). FastAPI automatically serves `frontend/dist` at `/` when present.
2. On the Pi, install optional hardware packages (`pyserial`, `opencv-python`, `ultralytics`) and set `ROBOT_SIMULATION_MODE=false` in `.env`.
3. Install `deploy/robot-portal.service` into `/etc/systemd/system/`, then:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now robot-portal
   ```

## Completed Phases
- **Phase 1:** `AGENTS.md`, JWT auth, `SimulatedBridge` + fault-injection drawer, `SafetySupervisor`, allow-listed `ToolRegistry`, SQLite store, REST + WebSocket hub, `Overview` / `Drive` / `Power` / `Motors` / `Sensors` / `System` pages.
- **Phase 2:** `TaskPlanner`, `AssistantOrchestrator` (`GeminiLLMClient` + `OfflineRuleBasedClient`), `CameraPage` with toggleable detection overlay canvas, `AssistantPage` with inline tool-call audit cards & active task tracker.
- **Phase 3:** `SerialBridge` JSON-line UART protocol, OpenCV/YOLO hook in `VisionService`, supervised `start_follow_task` safety validation, push-to-talk Web Speech API + `/api/stt` endpoint, static SPA serving, and `deploy/robot-portal.service`.
