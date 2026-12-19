"""Environment-driven settings for the Robot Portal backend."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    robot_app_name: str = "AI-Powered Intelligent Robotic Vehicle Portal"
    robot_app_version: str = "0.1.0-phase1"
    robot_simulation_mode: bool = True

    robot_dev_username: str = "admin"
    robot_dev_password: str = "robot-dev-2026"
    robot_jwt_secret: str = "dev-only-secret-change-in-production-32chars"
    robot_jwt_expire_minutes: int = 720

    # Safety limits
    robot_max_speed: float = 0.30
    robot_max_angular_speed: float = 0.60
    robot_watchdog_timeout_ms: int = 500
    robot_max_command_duration_ms: int = 2000
    robot_obstacle_stop_cm: float = 35.0
    robot_low_battery_voltage: float = 11.1

    # Motor anomaly thresholds (simulated / baseline)
    robot_motor_overcurrent_amps: float = 2.8
    robot_motor_stall_current_amps: float = 1.6
    robot_motor_stall_min_cmd: float = 0.10
    robot_motor_stall_max_rpm: float = 5.0

    # Hardware serial bridge (Phase 3)
    robot_serial_port: str = "/dev/ttyUSB0"
    robot_serial_baudrate: int = 115200

    # Persistence
    robot_db_path: str = "data/robot_portal.db"

    # CORS
    robot_cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Optional LLM key (Phase 2)
    gemini_api_key: str = ""

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.robot_cors_origins.split(",") if o.strip()]

    @property
    def db_path(self) -> Path:
        return Path(self.robot_db_path)


@lru_cache
def get_settings() -> Settings:
    return Settings()
