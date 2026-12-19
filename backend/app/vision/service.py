"""Vision service — uses real OpenCV/YOLO camera only; never emits fake detections."""

from __future__ import annotations

import io
import time
from typing import Any, List, Optional

from PIL import Image, ImageDraw

from app.models import Detection, DetectionsPayload, SimFaultsState

try:
    import cv2  # type: ignore[import-untyped]
except ImportError:  # pragma: no cover - optional on dev laptops
    cv2 = None

try:
    from ultralytics import YOLO  # type: ignore[import-untyped]
except ImportError:  # pragma: no cover - optional on dev laptops
    YOLO = None


class VisionService:
    """Provides camera frames & object detections from real hardware only.

    When no physical camera is connected, returns `camera_status="unavailable"`
    with an empty detections list (zero fabricated bounding boxes).
    """

    def __init__(
        self,
        faults: SimFaultsState,
        use_real_camera: bool = False,
        camera_index: int = 0,
        yolo_model_path: str = "yolov8n.pt",
    ) -> None:
        self._faults = faults
        self._cap: Optional[Any] = None
        self._model: Optional[Any] = None
        self._backend = "unavailable"

        if use_real_camera and cv2 is not None:
            cap = cv2.VideoCapture(camera_index)
            if cap.isOpened():
                self._cap = cap
                self._backend = "opencv"
                if YOLO is not None:
                    try:
                        self._model = YOLO(yolo_model_path)
                        self._backend = "opencv+yolo"
                    except Exception:
                        self._model = None

    @property
    def backend_name(self) -> str:
        return self._backend

    def get_detections(self) -> DetectionsPayload:
        now = time.time()
        if self._faults.camera_lost or self._cap is None:
            return DetectionsPayload(
                timestamp=now,
                camera_status="unavailable",
                fps=0.0,
                detections=[],
            )

        if self._model is not None:
            ok, frame = self._cap.read()
            if not ok:
                return DetectionsPayload(timestamp=now, camera_status="unavailable", fps=0.0, detections=[])
            h, w = frame.shape[:2]
            results = self._model.track(frame, persist=True, verbose=False)
            items: List[Detection] = []
            for r in results:
                boxes = getattr(r, "boxes", None)
                if boxes is None:
                    continue
                for box in boxes:
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    cls_id = int(box.cls[0].item())
                    conf = float(box.conf[0].item())
                    tid = str(int(box.id[0].item())) if box.id is not None else None
                    items.append(
                        Detection(
                            class_name=str(r.names.get(cls_id, cls_id)),
                            confidence=round(conf, 3),
                            bbox=[
                                round(x1 / w, 3),
                                round(y1 / h, 3),
                                round((x2 - x1) / w, 3),
                                round((y2 - y1) / h, 3),
                            ],
                            track_id=tid,
                        )
                    )
            return DetectionsPayload(timestamp=now, camera_status="ok", fps=15.0, detections=items)

        return DetectionsPayload(
            timestamp=now,
            camera_status="ok",
            fps=0.0,
            detections=[],
        )

    def render_jpeg_frame(self, detections: DetectionsPayload) -> bytes:
        if self._cap is not None and cv2 is not None and detections.camera_status == "ok":
            ok, frame = self._cap.read()
            if ok:
                enc_ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 75])
                if enc_ok:
                    return bytes(buf.tobytes())

        w, h = 640, 360
        img = Image.new("RGB", (w, h), (6, 8, 12))
        draw = ImageDraw.Draw(img)
        draw.rectangle([w // 2 - 170, h // 2 - 40, w // 2 + 170, h // 2 + 40], outline=(255, 69, 58), width=2)
        draw.text((w // 2 - 84, h // 2 - 12), "CAMERA UNAVAILABLE", fill=(255, 105, 97))
        draw.text((w // 2 - 102, h // 2 + 8), "No physical camera connected", fill=(161, 161, 170))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=75)
        return buf.getvalue()
