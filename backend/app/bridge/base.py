"""HardwareBridge abstract interface."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Dict

from app.models import MotorId, TelemetrySnapshot


class HardwareBridge(ABC):
    """Abstraction layer separating portal logic from motor/sensor hardware."""

    @abstractmethod
    def apply_velocity(self, linear: float, angular: float) -> None:
        """Send bounded normalized velocity (-1..1) to the motor controller."""

    @abstractmethod
    def stop_motors(self) -> None:
        """Immediately command zero speed on all wheels."""

    @abstractmethod
    def read_telemetry(self) -> TelemetrySnapshot:
        """Read current battery, motor, sensor, and system telemetry."""

    @abstractmethod
    def get_motor_targets(self) -> Dict[MotorId, float]:
        """Return the last commanded normalized speed per motor."""

    @property
    @abstractmethod
    def is_simulated(self) -> bool:
        """True if this bridge produces simulated data."""

    def close(self) -> None:
        """Optional cleanup hook."""
