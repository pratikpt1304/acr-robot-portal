<div align="center">

<img src="frontend/public/logo.png" alt="ACR Rover Logo" width="128" height="128" style="border-radius: 28px;" />

# ACR Robot Control Portal

**Safety-first web control portal & installable PWA for a four-wheel AI robot (Raspberry Pi 5).**

Built with a deterministic safety supervisor, allow-listed AI tool calling, honest real-time telemetry (zero fabricated sensor values), and an **Apple Dark Liquid Glass** responsive UI.

![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-REST%20%2B%20WS-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18%20%2B%20TypeScript-61DAFB?logo=react&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-Installable-0A84FF?logo=pwa&logoColor=white)
![Tests](https://img.shields.io/badge/pytest-21%20passed-30D158)

**[🌐 Live Frontend & PWA Demo](https://acr.imtech-fy.workers.dev)** *(UI showcase — motor-control backend stays strictly local per safety rules)*

</div>

---

## ✨ Key Features

- **🛡️ Deterministic Safety Supervisor (Independent of AI)**
  - Latching software **E-STOP** with deliberate reset confirmation (highest priority)
  - Automatic **500 ms watchdog** & command timeout if heartbeats stop
  - Server-side linear/angular speed caps (default `30%`)
  - Independent **front obstacle interlock** (`< 35 cm` blocks forward drive while allowing reverse)
  - Explicit mode & authority separation (`manual` / `voice` / `autonomy`)
- **🤖 Grounded AI Assistant & Task Planner**
  - Allow-listed tool calling only — the LLM **never** emits raw motor, GPIO, or PWM signals
  - Optional **Gemini** (`GEMINI_API_KEY`) with automatic **`OfflineRuleBasedClient`** fallback (works with no internet)
  - Asks clarifying questions for ambiguous requests (e.g. `"go forward a bit"`) instead of moving
  - Inline tool-call audit trail (`APPROVED` / `REJECTED`) and step-by-step task card with safe pause on camera loss
  - Browser push-to-talk voice (**Web Speech API** + TTS replies) and `/api/stt` endpoint hook
- **📊 Honest Telemetry (Zero Fake Data)**
  - Every sensor field uses `{ value: T | null, status: "ok" | "stale" | "unavailable" | "fault" }`
  - Unconnected hardware is honestly reported as **`Unavailable`** / **`Disconnected`** (never fabricated)
  - Estimated battery State of Charge is explicitly labelled **`estimated`**
- **📱 Apple Dark Liquid Glass UI + Installable PWA**
  - Frosted glassmorphism dark mode with mobile-first safe-area support
  - Installable on **iPhone/iPad** (*Share → Add to Home Screen*) and **Android/Desktop Chrome** (*Install App*)
  - Safety-safe service worker caches only the UI shell — **never** caches `/api/*`, `/ws`, or `/video`
  - Hold-to-move D-Pad, keyboard `WASD`/Arrows, and proportional touch joystick
- **🔌 Hardware & Vision Ready**
  - `HardwareBridge` abstraction with `SerialBridge` (JSON-line UART protocol for ESP32/Arduino)
  - `VisionService` with optional **OpenCV + YOLO** tracking hook and MJPEG stream (`/video`)

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    UI["React + TS PWA\n(Laptop & Phone)"] <-->|"REST + JWT\nWebSocket /ws"| API["FastAPI Server\n(Raspberry Pi 5)"]
    API --> AI["AI Orchestrator\n(Gemini / Offline)"]
    AI -->|"Allow-listed\nTools Only"| TOOLS["ToolRegistry\n(Pydantic Validation)"]
    UI -->|"Drive / E-Stop"| SAFETY["SafetySupervisor\n(E-Stop · Watchdog · Interlock)"]
    TOOLS --> SAFETY
    SAFETY --> BRIDGE["HardwareBridge\n(SerialBridge / No-HW)"]
    BRIDGE --> MCU["ESP32 / Arduino\nMotors & Sensors"]
```

---

## 🧰 Allow-Listed AI Tools

| Tool | Arguments | Safety Behavior |
|---|---|---|
| `get_robot_status` | none | Reads mode, authority, E-stop, obstacle & task state |
| `get_battery_status` | none | Returns voltage, current & estimated SoC (or `null` if unavailable) |
| `get_motor_telemetry` | `motor_id?` | Reads encoder RPM, current, temperature & fault flags |
| `get_camera_detections` | `class_filter?` | Latest detections only (never claims physical distance) |
| `set_drive_velocity` | `linear_speed, angular_speed, duration` | Clamped, expires automatically, blocked by E-stop/obstacle/wrong mode |
| `stop_robot` | `reason` | Always allowed (highest safety priority) |
| `start_follow_task` | `target_id, max_speed` | Requires `autonomy` mode, live camera, visible target & clear obstacle path |
| `cancel_current_task` | none | Always allowed; stops robot and clears active task |

---

## 🚀 Quick Start

### 1. Environment Configuration
Copy `.env.example` to `.env` if you want to customize credentials, safety limits, or add `GEMINI_API_KEY`:
- Default dev username: `admin`
- Default dev password: `robot-dev-2026`

### 2. Backend (FastAPI + WebSocket)
```bash
cd backend
uv venv --python 3.12
uv pip install --link-mode=copy -r requirements.txt
# Windows PowerShell:
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
# Linux / Raspberry Pi:
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Interactive API docs: `http://127.0.0.1:8000/docs`

### 3. Frontend (React + Vite PWA)
```bash
cd frontend
npm install
npm run dev
```

Open **`http://127.0.0.1:5173/`** and sign in.

### 4. Run Tests
```bash
cd backend
# Windows:
.\.venv\Scripts\python.exe -m pytest -v
# Linux / Pi:
.venv/bin/pytest -v
```

> **21/21 backend tests passing** (`test_safety.py`, `test_tools.py`, `test_auth_and_api.py`, `test_assistant.py`, `test_phase3.py`).  
> **Frontend TypeScript (`tsc --noEmit`):** 0 errors.

---

## 🔌 ESP32 / Arduino UART Protocol (`SerialBridge`)

Newline-delimited JSON over USB serial (`115200` baud by default):

```json
// Pi -> MCU
{"cmd":"vel","lin":0.20,"ang":0.00,"seq":42}
{"cmd":"stop","seq":43}

// MCU -> Pi
{"v":12.1,"i":1.4,"rpm":[40,40,39,41],"mi":[0.3,0.3,0.3,0.3],"dist_cm":85.0,"imu":[0.1,-0.2,90.0]}
```

---

## 🍓 Raspberry Pi 5 Deployment

1. Build the frontend on the Pi (`cd frontend && npm run build`). FastAPI automatically serves `frontend/dist` at `/` when present.
2. Install optional hardware packages (`pyserial`, `opencv-python`, `ultralytics`) and set `ROBOT_SIMULATION_MODE=false` in `.env`.
3. Install the included systemd service:
   ```bash
   sudo cp deploy/robot-portal.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now robot-portal
   ```

---

## 📁 Project Structure

```text
acr-robot-portal/
├── AGENTS.md                  # Permanent safety & engineering rules
├── .env.example               # Environment configuration template
├── deploy/
│   └── robot-portal.service   # Raspberry Pi systemd unit
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI routes, WS, MJPEG, SPA serving
│   │   ├── auth.py            # JWT auth for REST, /ws, and /video
│   │   ├── safety.py          # E-stop, watchdog, speed cap, obstacle interlock
│   │   ├── tools.py           # 8 allow-listed AI tools + Pydantic validation
│   │   ├── assistant.py       # Gemini client + OfflineRuleBased fallback
│   │   ├── planner.py         # Task state machine & camera-loss auto-pause
│   │   ├── state.py           # Shared RobotState
│   │   ├── store.py           # SQLite events & logs
│   │   ├── bridge/            # HardwareBridge, SerialBridge, No-HW bridge
│   │   └── vision/            # OpenCV + YOLO hook
│   └── tests/                 # 21 pytest safety, tool, API & AI tests
└── frontend/
    ├── public/                # PWA manifest, sw.js, logo & app icons
    └── src/
        ├── components/        # Layout, EStopButton, DPad, Joystick, InstallAppButton
        ├── pages/             # Login, Overview, Drive, Assistant, Camera, Power, Motors, Sensors, System
        └── lib/               # API client, WebSocket hub, Zustand store, types
```

---

## 🔒 Security Notes

- Always keep the robot portal on a **trusted local network** — never expose unauthenticated robot controls to the public internet.
- Change `ROBOT_DEV_PASSWORD` and `ROBOT_JWT_SECRET` in `.env` before real-world deployment.
