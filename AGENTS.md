# AGENTS.md — Permanent Project Rules

## Project
Web portal for a four-wheel AI robot (Raspberry Pi 5). The portal is the main control and monitoring interface. It is served by the Pi over a trusted local network and must work on laptop and phone browsers.

## Non-negotiable safety rules
1. The AI/LLM never sends raw motor, GPIO or PWM signals. It may only call the allow-listed tools in `backend/app/tools.py`.
2. Every tool call is validated for type, speed bounds, duration, current mode, sensor health and E-stop state before execution.
3. Movement commands expire automatically (default 500 ms) unless renewed by the control loop. If the command stream stops, the robot stops.
4. E-stop (software) has the highest priority. While E-stop is latched, all movement requests are rejected until a deliberate reset.
5. Obstacle interlock runs in the safety supervisor, independent of the AI. If distance is below the threshold, forward motion is blocked even if the AI or user asks for it.
6. Basic driving, stop and status must work with no internet and no LLM.
7. Never invent sensor values. If a reading does not exist, return `null` and show "Unavailable" in the UI. Estimated values (battery %) are labelled "estimated".
8. Do not expose the control server to the public internet. Require authentication on every API and WebSocket route.

## Tech stack
- Backend: Python 3.11+, FastAPI, WebSocket, Pydantic v2, SQLite
- Frontend: React + TypeScript + Vite, Tailwind CSS, Zustand for state, Recharts for charts
- Realtime: one WebSocket (`/ws`) for telemetry, assistant state and task progress
- Video: MJPEG endpoint `/video` first (simple, works in `<img>`); WebRTC later
- Hardware abstraction: a `HardwareBridge` interface with two implementations: `SimulatedBridge` (default, no hardware needed) and `SerialBridge` (USB serial to the ESP32/Arduino motor controller)
- LLM: provider-agnostic `LLMClient` interface with tool calling; Gemini implementation first; an `OfflineRuleBased` fallback that handles basic commands without internet

## Coding conventions
- Type hints everywhere in Python; strict TypeScript.
- Every telemetry field is `value | null` plus a `status`: `ok | stale | unavailable | fault`.
- Write pytest tests for `safety.py` and `tools.py` before the UI is polished.
- Keep secrets in `.env`; never commit them. Provide `.env.example`.
- After each phase: run tests, start the app, and provide a short summary plus how to run it.
