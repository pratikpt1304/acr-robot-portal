"""SQLite persistence for robot events, logs, and configuration."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from app.models import EventRecord

LogLevel = Literal["info", "warning", "error", "safety"]


class TelemetryStore:
    """Thread-safe lightweight SQLite store for events and logs."""

    def __init__(self, db_path: Path) -> None:
        self._db_path = db_path
        self._lock = threading.Lock()
        if str(db_path) != ":memory:":
            db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(str(db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp REAL NOT NULL,
                    level TEXT NOT NULL,
                    category TEXT NOT NULL,
                    message TEXT NOT NULL,
                    details_json TEXT NOT NULL DEFAULT '{}'
                )
                """
            )
            self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS config (
                    key TEXT PRIMARY KEY,
                    value_json TEXT NOT NULL,
                    updated_at REAL NOT NULL
                )
                """
            )
            self._conn.commit()

    def record_event(
        self,
        level: LogLevel,
        category: str,
        message: str,
        details: Optional[Dict[str, Any]] = None,
    ) -> EventRecord:
        ts = time.time()
        payload = json.dumps(details or {})
        with self._lock:
            cursor = self._conn.execute(
                """
                INSERT INTO events (timestamp, level, category, message, details_json)
                VALUES (?, ?, ?, ?, ?)
                """,
                (ts, level, category, message, payload),
            )
            self._conn.commit()
            event_id = int(cursor.lastrowid or 0)
        return EventRecord(
            id=event_id,
            timestamp=ts,
            level=level,
            category=category,
            message=message,
            details=details or {},
        )

    def get_events(
        self,
        limit: int = 50,
        level: Optional[str] = None,
    ) -> List[EventRecord]:
        safe_limit = max(1, min(limit, 500))
        with self._lock:
            if level and level != "all":
                rows = self._conn.execute(
                    """
                    SELECT id, timestamp, level, category, message, details_json
                    FROM events
                    WHERE level = ?
                    ORDER BY id DESC
                    LIMIT ?
                    """,
                    (level, safe_limit),
                ).fetchall()
            else:
                rows = self._conn.execute(
                    """
                    SELECT id, timestamp, level, category, message, details_json
                    FROM events
                    ORDER BY id DESC
                    LIMIT ?
                    """,
                    (safe_limit,),
                ).fetchall()
        records: List[EventRecord] = []
        for row in rows:
            try:
                details = json.loads(row["details_json"])
            except json.JSONDecodeError:
                details = {}
            records.append(
                EventRecord(
                    id=int(row["id"]),
                    timestamp=float(row["timestamp"]),
                    level=row["level"],
                    category=row["category"],
                    message=row["message"],
                    details=details,
                )
            )
        return records

    def set_config(self, key: str, value: Any) -> None:
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO config (key, value_json, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
                """,
                (key, json.dumps(value), time.time()),
            )
            self._conn.commit()

    def get_config(self, key: str, default: Any = None) -> Any:
        with self._lock:
            row = self._conn.execute(
                "SELECT value_json FROM config WHERE key = ?",
                (key,),
            ).fetchone()
        if not row:
            return default
        return json.loads(row["value_json"])

    def close(self) -> None:
        with self._lock:
            self._conn.close()
