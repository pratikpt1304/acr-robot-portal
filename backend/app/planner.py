"""Task planner state machine (idle, running, paused, done, failed)."""

from __future__ import annotations

import threading
import time
import uuid
from typing import Callable, List, Optional

from app.models import ActiveTask, TaskStatus
from app.state import RobotState


class TaskPlanner:
    """Tracks multi-step robot tasks and enforces fail-safe pause on sensor loss."""

    def __init__(self, state: RobotState) -> None:
        self._state = state
        self._lock = threading.Lock()
        self._requires_camera: bool = False
        self._on_change: Optional[Callable[[ActiveTask], None]] = None

    def set_listener(self, listener: Callable[[ActiveTask], None]) -> None:
        self._on_change = listener

    def _emit(self, task: ActiveTask) -> None:
        if self._on_change is not None:
            self._on_change(task.model_copy())

    def start_task(
        self,
        title: str,
        steps: List[str],
        requires_camera: bool = False,
        note: Optional[str] = None,
    ) -> ActiveTask:
        with self._lock:
            self._requires_camera = requires_camera
            task = ActiveTask(
                id=f"task-{uuid.uuid4().hex[:8]}",
                title=title,
                status=TaskStatus.RUNNING,
                steps=steps,
                current_step=0,
                note=note,
            )
            with self._state.lock():
                self._state.active_task = task
        self._emit(task)
        return task

    def advance_step(self, note: Optional[str] = None) -> ActiveTask:
        with self._lock:
            with self._state.lock():
                task = self._state.active_task.model_copy()
                if task.status != TaskStatus.RUNNING:
                    return task
                if task.current_step + 1 < len(task.steps):
                    task.current_step += 1
                    task.note = note
                else:
                    task.status = TaskStatus.DONE
                    task.note = note or "Completed"
                    self._requires_camera = False
                self._state.active_task = task
        self._emit(task)
        return task

    def pause_if_camera_lost(self, camera_status: str) -> Optional[ActiveTask]:
        """Pause any running vision-dependent task if camera goes unavailable."""
        with self._lock:
            if not self._requires_camera or camera_status == "ok":
                return None
            with self._state.lock():
                task = self._state.active_task.model_copy()
                if task.status != TaskStatus.RUNNING:
                    return None
                task.status = TaskStatus.PAUSED
                task.note = "Camera unavailable — vision-dependent task paused safely."
                self._state.active_task = task
        self._emit(task)
        return task

    def complete_task(self, note: str = "Completed") -> ActiveTask:
        with self._lock:
            self._requires_camera = False
            with self._state.lock():
                task = self._state.active_task.model_copy()
                task.status = TaskStatus.DONE
                task.note = note
                if task.steps:
                    task.current_step = len(task.steps) - 1
                self._state.active_task = task
        self._emit(task)
        return task

    def fail_task(self, reason: str) -> ActiveTask:
        with self._lock:
            self._requires_camera = False
            with self._state.lock():
                task = self._state.active_task.model_copy()
                task.status = TaskStatus.FAILED
                task.note = reason
                self._state.active_task = task
        self._emit(task)
        return task

    def cancel_task(self, reason: str = "Cancelled by user") -> ActiveTask:
        with self._lock:
            self._requires_camera = False
            task = ActiveTask(
                id=None,
                title="No active task",
                status=TaskStatus.IDLE,
                steps=[],
                current_step=0,
                note=f"{reason} ({time.strftime('%H:%M:%S')})",
            )
            with self._state.lock():
                self._state.active_task = task
        self._emit(task)
        return task
