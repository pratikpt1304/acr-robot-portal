"""Provider-agnostic AI Assistant orchestration with allow-listed tool calling.

Includes:
- OfflineRuleBasedClient (default when no GEMINI_API_KEY is configured or offline)
- GeminiLLMClient (optional cloud LLM using Gemini REST API when GEMINI_API_KEY is set)
"""

from __future__ import annotations

import re
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

import httpx

from app.config import Settings
from app.models import TaskStatus, ToolCallResult
from app.planner import TaskPlanner
from app.state import RobotState
from app.tools import ToolRegistry

SYSTEM_PROMPT = """You are the AI assistant for a four-wheel mobile robot.
Strict rules:
1. You NEVER emit raw motor, GPIO, or PWM signals. Only call allow-listed robot tools.
2. Understand natural paraphrases. For ambiguous movement requests (like "go forward a bit" or "move closer"), ask a clarifying question and DO NOT call set_drive_velocity.
3. Answer telemetry questions ONLY from tool results. If a value is null/unavailable, say it is unavailable and never guess.
4. NEVER claim a physical distance from camera detections alone.
5. If a requested action cannot be done safely with current sensors, explain why instead of attempting it.
6. Multi-step requests should be broken into clear steps.
"""


@dataclass
class AssistantResponse:
    reply: str
    tool_calls: List[ToolCallResult] = field(default_factory=list)
    provider: str = "offline_rule_based"
    needs_clarification: bool = False
    task_updated: bool = False


class LLMClient(ABC):
    @property
    @abstractmethod
    def provider_name(self) -> str:
        ...

    @abstractmethod
    async def handle_message(
        self,
        text: str,
        history: List[Dict[str, str]],
        tools: ToolRegistry,
        planner: TaskPlanner,
        state: RobotState,
    ) -> AssistantResponse:
        ...


class OfflineRuleBasedClient(LLMClient):
    """Deterministic local fallback — works with zero internet and no API key."""

    @property
    def provider_name(self) -> str:
        return "offline_rule_based"

    async def handle_message(
        self,
        text: str,
        history: List[Dict[str, str]],
        tools: ToolRegistry,
        planner: TaskPlanner,
        state: RobotState,
    ) -> AssistantResponse:
        del history
        msg = text.strip()
        low = msg.lower()
        calls: List[ToolCallResult] = []

        # 1. Highest priority: immediate stop commands
        if re.search(r"\b(stop|halt|freeze|brake|abort)\b", low) and "cancel" not in low:
            res = tools.execute("stop_robot", {"reason": "assistant_voice_stop"})
            calls.append(res)
            return AssistantResponse(
                reply="Stopping the robot immediately.",
                tool_calls=calls,
                provider=self.provider_name,
            )

        # 2. Cancel active task
        if re.search(r"\bcancel\b.*\btask\b|\bclear task\b", low):
            res = tools.execute("cancel_current_task", {})
            calls.append(res)
            planner.cancel_task("Cancelled via assistant")
            return AssistantResponse(
                reply="Active task cancelled and robot stopped.",
                tool_calls=calls,
                provider=self.provider_name,
                task_updated=True,
            )

        # 3. Follow person request (Phase 3 stub)
        if re.search(r"\bfollow\b", low):
            res = tools.execute("start_follow_task", {"target_id": "p-1", "max_speed": 0.2})
            calls.append(res)
            return AssistantResponse(
                reply=f"I cannot follow a target right now: {res.reason}",
                tool_calls=calls,
                provider=self.provider_name,
            )

        # 4. Multi-step visual search task (e.g. "look around, find a chair, and tell me where it is")
        if re.search(r"\b(look around|find|detect|see|camera|what do you see|spot)\b", low):
            target_match = re.search(r"\b(chair|person|bottle)\b", low)
            target_class = target_match.group(1) if target_match else None
            planner.start_task(
                title=f"Visual inspection{f' ({target_class})' if target_class else ''}",
                steps=[
                    "Check camera availability",
                    f"Inspect detections for {target_class or 'objects'}",
                    "Report results without claiming physical distance",
                ],
                requires_camera=True,
            )
            det_res = tools.execute("get_camera_detections", {"class_filter": target_class})
            calls.append(det_res)
            payload = det_res.result or {}
            if payload.get("camera_status") != "ok":
                planner.pause_if_camera_lost("unavailable")
                return AssistantResponse(
                    reply="The camera is currently unavailable, so I paused the visual task and cannot inspect the scene.",
                    tool_calls=calls,
                    provider=self.provider_name,
                    task_updated=True,
                )
            items = payload.get("detections", [])
            planner.complete_task(f"Found {len(items)} matching detection(s)")
            if not items:
                return AssistantResponse(
                    reply=(
                        f"I checked the camera feed and did not detect any {target_class or 'objects'}. "
                        "Note: camera detections do not measure physical distance."
                    ),
                    tool_calls=calls,
                    provider=self.provider_name,
                    task_updated=True,
                )
            summary = ", ".join(
                f"{d['class_name']} ({int(round(d['confidence'] * 100))}%)" for d in items
            )
            return AssistantResponse(
                reply=(
                    f"I currently detect: {summary}. "
                    "I cannot claim a physical distance from the camera alone without a depth sensor."
                ),
                tool_calls=calls,
                provider=self.provider_name,
                task_updated=True,
            )

        # 5. Battery status query
        if re.search(r"\b(battery|charge|soc|power|voltage|volt)\b", low):
            res = tools.execute("get_battery_status", {})
            calls.append(res)
            b = res.result or {}
            v = (b.get("voltage_v") or {}).get("value")
            i = (b.get("current_a") or {}).get("value")
            soc = (b.get("estimated_soc_pct") or {}).get("value")
            if v is None and soc is None:
                return AssistantResponse(
                    reply="Battery telemetry is currently unavailable. I will not guess the charge level.",
                    tool_calls=calls,
                    provider=self.provider_name,
                )
            parts = []
            if v is not None:
                parts.append(f"{v:.2f} V")
            if i is not None:
                parts.append(f"{i:.2f} A")
            if soc is not None:
                parts.append(f"{soc:.1f}% (estimated)")
            warn = " Low-voltage warning is active!" if b.get("low_voltage_warning") else ""
            return AssistantResponse(
                reply=f"Battery status: {', '.join(parts)}.{warn}",
                tool_calls=calls,
                provider=self.provider_name,
            )

        # 6. Motor telemetry query
        if re.search(r"\b(motor|motors|rpm|stall|overcurrent|wheel|wheels)\b", low):
            res = tools.execute("get_motor_telemetry", {})
            calls.append(res)
            motors = res.result if isinstance(res.result, list) else []
            if not motors:
                return AssistantResponse(
                    reply="Motor telemetry is currently unavailable.",
                    tool_calls=calls,
                    provider=self.provider_name,
                )
            anomalies = [
                f"{m['motor_id']} ({m['fault_detail'] or m['fault_kind']})"
                for m in motors
                if m.get("fault_kind") not in ("none", None)
            ]
            if anomalies:
                return AssistantResponse(
                    reply=f"Motor alerts detected: {'; '.join(anomalies)}.",
                    tool_calls=calls,
                    provider=self.provider_name,
                )
            rpm_str = ", ".join(
                f"{m['motor_id']}: {m['encoder_rpm']['value']:.1f} RPM"
                if m["encoder_rpm"]["value"] is not None
                else f"{m['motor_id']}: unavailable"
                for m in motors
            )
            return AssistantResponse(
                reply=f"All 4 motors nominal. Encoders: {rpm_str}.",
                tool_calls=calls,
                provider=self.provider_name,
            )

        # 7. General robot status query
        if re.search(r"\b(status|state|mode|health|estop|e-stop|obstacle|distance)\b", low):
            res = tools.execute("get_robot_status", {})
            calls.append(res)
            s = res.result or {}
            dist = s.get("obstacle_distance_cm")
            dist_text = f"{dist:.1f} cm" if dist is not None else "unavailable"
            estop_text = "LATCHED" if s.get("estop_latched") else "clear"
            return AssistantResponse(
                reply=(
                    f"Mode: {s.get('mode')}, authority: {s.get('authority')}, "
                    f"E-stop: {estop_text}, front distance: {dist_text}, "
                    f"obstacle interlock: {'BLOCKED' if s.get('obstacle_blocked') else 'clear'}."
                ),
                tool_calls=calls,
                provider=self.provider_name,
            )

        # 8. Movement commands — enforce clarification for ambiguous phrases!
        move_match = re.search(r"\b(forward|ahead|straight|reverse|backward|back|left|right|move|drive|go)\b", low)
        if move_match:
            ambiguous = bool(re.search(r"\b(a bit|a little|slightly|closer|towards|toward|some)\b", low))
            speed_match = re.search(r"(\d+(?:\.\d+)?)\s*%", low)
            dur_match = re.search(r"(\d+(?:\.\d+)?)\s*(s|sec|second|seconds)\b", low)

            if ambiguous or (not speed_match and not dur_match):
                return AssistantResponse(
                    reply=(
                        "That movement request is ambiguous. Please specify a direction, speed percentage "
                        "(up to 30%), and duration in seconds — for example: 'move forward at 20% for 0.5 seconds'. "
                        "I have not moved the robot."
                    ),
                    tool_calls=calls,
                    provider=self.provider_name,
                    needs_clarification=True,
                )

            speed = float(speed_match.group(1)) / 100.0 if speed_match else 0.15
            duration = float(dur_match.group(1)) if dur_match else 0.4
            lin = 0.0
            ang = 0.0
            if re.search(r"\b(forward|ahead|straight)\b", low):
                lin = speed
            elif re.search(r"\b(reverse|backward|back)\b", low):
                lin = -speed
            elif re.search(r"\bleft\b", low):
                ang = -speed
            elif re.search(r"\bright\b", low):
                ang = speed
            else:
                return AssistantResponse(
                    reply="Please specify a direction (forward, reverse, left, or right). I have not moved the robot.",
                    tool_calls=calls,
                    provider=self.provider_name,
                    needs_clarification=True,
                )

            res = tools.execute(
                "set_drive_velocity",
                {"linear_speed": lin, "angular_speed": ang, "duration": duration},
            )
            calls.append(res)
            if not res.approved:
                return AssistantResponse(
                    reply=f"Safety supervisor rejected movement: {res.reason}",
                    tool_calls=calls,
                    provider=self.provider_name,
                )
            return AssistantResponse(
                reply=(
                    f"Executed bounded movement (linear={res.result['executed_linear']}, "
                    f"angular={res.result['executed_angular']}, {res.result['duration_ms']} ms)."
                ),
                tool_calls=calls,
                provider=self.provider_name,
            )

        del state
        return AssistantResponse(
            reply=(
                "I'm running in offline rule-based mode. You can ask for robot status, battery, motors, "
                "what the camera sees, say 'stop', or give an explicit drive command (e.g. "
                "'move forward at 20% for 0.4 seconds')."
            ),
            tool_calls=calls,
            provider=self.provider_name,
        )


class GeminiLLMClient(LLMClient):
    """Optional Gemini REST tool-calling client; falls back cleanly to OfflineRuleBasedClient on failure."""

    def __init__(self, api_key: str, fallback: OfflineRuleBasedClient) -> None:
        self._api_key = api_key
        self._fallback = fallback

    @property
    def provider_name(self) -> str:
        return "gemini"

    async def handle_message(
        self,
        text: str,
        history: List[Dict[str, str]],
        tools: ToolRegistry,
        planner: TaskPlanner,
        state: RobotState,
    ) -> AssistantResponse:
        # Stop command always bypasses network latency for safety!
        if re.search(r"\b(stop|halt|freeze|brake)\b", text.strip().lower()):
            return await self._fallback.handle_message(text, history, tools, planner, state)

        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"gemini-2.0-flash:generateContent?key={self._api_key}"
        )
        tool_decls = [
            {"name": "get_robot_status", "description": "Read mode, connection, E-stop, obstacle and task state", "parameters": {"type": "OBJECT", "properties": {}}},
            {"name": "get_battery_status", "description": "Read voltage, current, estimated SoC (or null if unavailable)", "parameters": {"type": "OBJECT", "properties": {}}},
            {"name": "get_motor_telemetry", "description": "Read encoder RPM, current, temperature and faults", "parameters": {"type": "OBJECT", "properties": {"motor_id": {"type": "STRING", "enum": ["FL", "FR", "RL", "RR"]}}}},
            {"name": "get_camera_detections", "description": "Read latest camera detections (no physical distance)", "parameters": {"type": "OBJECT", "properties": {"class_filter": {"type": "STRING"}}}},
            {"name": "set_drive_velocity", "description": "Request bounded movement; never call for ambiguous requests", "parameters": {"type": "OBJECT", "properties": {"linear_speed": {"type": "NUMBER"}, "angular_speed": {"type": "NUMBER"}, "duration": {"type": "NUMBER"}}, "required": ["linear_speed", "angular_speed", "duration"]}},
            {"name": "stop_robot", "description": "Request immediate stop", "parameters": {"type": "OBJECT", "properties": {"reason": {"type": "STRING"}}, "required": ["reason"]}},
            {"name": "cancel_current_task", "description": "Cancel active task and stop", "parameters": {"type": "OBJECT", "properties": {}}},
        ]

        contents = [
            {"role": "user" if h["role"] == "user" else "model", "parts": [{"text": h["text"]}]}
            for h in history[-6:]
        ]
        contents.append({"role": "user", "parts": [{"text": text}]})

        body = {
            "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": contents,
            "tools": [{"function_declarations": tool_decls}],
        }

        calls: List[ToolCallResult] = []
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, json=body)
                resp.raise_for_status()
                data = resp.json()

            candidates = data.get("candidates") or []
            if not candidates:
                return await self._fallback.handle_message(text, history, tools, planner, state)

            parts = candidates[0].get("content", {}).get("parts", [])
            reply_texts: List[str] = []
            for p in parts:
                if "text" in p:
                    reply_texts.append(p["text"])
                if "functionCall" in p:
                    fc = p["functionCall"]
                    name = fc.get("name", "")
                    args = fc.get("args", {})
                    result = tools.execute(name, args)
                    calls.append(result)

            if calls and not reply_texts:
                # Ask Gemini to summarize tool results grounded in actual data
                followup_contents = contents + [
                    {"role": "model", "parts": parts},
                    {
                        "role": "user",
                        "parts": [
                            {
                                "functionResponse": {
                                    "name": c.tool,
                                    "response": {"approved": c.approved, "reason": c.reason, "result": c.result},
                                }
                            }
                            for c in calls
                        ],
                    },
                ]
                async with httpx.AsyncClient(timeout=10.0) as client:
                    r2 = await client.post(url, json={"system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]}, "contents": followup_contents})
                    r2.raise_for_status()
                    d2 = r2.json()
                    for p in (d2.get("candidates", [{}])[0].get("content", {}).get("parts", [])):
                        if "text" in p:
                            reply_texts.append(p["text"])

            return AssistantResponse(
                reply=" ".join(reply_texts).strip() or "Done.",
                tool_calls=calls,
                provider=self.provider_name,
            )
        except Exception:
            # Graceful offline fallback — robot assistant keeps functioning
            fallback_res = await self._fallback.handle_message(text, history, tools, planner, state)
            fallback_res.provider = "offline_rule_based (gemini fallback)"
            return fallback_res


class AssistantOrchestrator:
    """Manages session transcript, provider selection, and tool-call execution."""

    def __init__(self, settings: Settings, state: RobotState, tools: ToolRegistry, planner: TaskPlanner) -> None:
        self._state = state
        self._tools = tools
        self._planner = planner
        self._offline = OfflineRuleBasedClient()
        self._client: LLMClient = (
            GeminiLLMClient(settings.gemini_api_key, self._offline)
            if settings.gemini_api_key
            else self._offline
        )
        self._history: List[Dict[str, Any]] = []

    @property
    def provider_name(self) -> str:
        return self._client.provider_name

    def get_history(self) -> List[Dict[str, Any]]:
        return list(self._history)

    async def process_user_message(self, text: str) -> AssistantResponse:
        now = time.time()
        self._history.append({"role": "user", "text": text, "timestamp": now})
        if len(self._history) > 40:
            self._history = self._history[-40:]

        res = await self._client.handle_message(
            text=text,
            history=[{"role": h["role"], "text": h["text"]} for h in self._history[:-1]],
            tools=self._tools,
            planner=self._planner,
            state=self._state,
        )
        self._history.append(
            {
                "role": "assistant",
                "text": res.reply,
                "timestamp": time.time(),
                "provider": res.provider,
                "tool_calls": [tc.model_dump(mode="json") for tc in res.tool_calls],
            }
        )
        return res

    def cancel_task(self) -> ToolCallResult:
        res = self._tools.execute("cancel_current_task", {})
        self._planner.cancel_task("Cancelled by user")
        return res
