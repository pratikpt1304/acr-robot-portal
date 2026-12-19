import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Eye, EyeOff } from 'lucide-react';
import { ApertureSpinner, VisionScanBrackets } from '../components/Loaders';
import { useRobotStore } from '../lib/store';

export const CameraPage: React.FC = () => {
  const token = useRobotStore((s) => s.token);
  const det = useRobotStore((s) => s.detections);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [showOverlay, setShowOverlay] = useState(true);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);

  const cameraOk = det?.camera_status === 'ok';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!showOverlay || !det || !cameraOk) return;

    for (const d of det.detections) {
      const [bx, by, bw, bh] = d.bbox;
      const x = bx * w;
      const y = by * h;
      const rw = bw * w;
      const rh = bh * h;
      const isSelected = Boolean(selectedTrackId && d.track_id === selectedTrackId);

      ctx.strokeStyle = isSelected ? '#f59e0b' : '#06b6d4';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeRect(x, y, rw, rh);

      const label = `${d.class_name} ${(d.confidence * 100).toFixed(0)}%${d.track_id ? ` [${d.track_id}]` : ''}`;
      ctx.font = 'bold 12px ui-monospace, monospace';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = isSelected ? '#f59e0b' : '#06b6d4';
      ctx.fillRect(x, Math.max(0, y - 20), tw + 10, 20);
      ctx.fillStyle = '#070a0f';
      ctx.fillText(label, x + 5, Math.max(14, y - 6));
    }
  }, [det, showOverlay, cameraOk, selectedTrackId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <ApertureSpinner className="w-5 h-5" color="#64D2FF" />
            Camera &amp; Perception
          </h1>
          <p className="text-xs text-slate-400">
            Live MJPEG stream with interactive detection overlay. Visual detections never measure physical distance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className="h-9 px-3.5 rounded-full apple-btn text-xs font-medium text-white/90 flex items-center gap-1.5"
          >
            {showOverlay ? <Eye className="w-3.5 h-3.5 text-[#64B5FF]" /> : <EyeOff className="w-3.5 h-3.5 text-white/50" />}
            {showOverlay ? 'Overlay On' : 'Overlay Off'}
          </button>
          <span
            className={`text-[11px] font-mono px-2.5 py-1 rounded-full border ${
              cameraOk
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                : 'bg-red-500/15 text-red-300 border-red-500/40'
            }`}
          >
            {cameraOk ? `${det.fps.toFixed(1)} FPS · OK` : 'CAMERA UNAVAILABLE'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        <div className="xl:col-span-3 apple-card p-3">
          <div className="relative aspect-video rounded-lg overflow-hidden border border-slate-800 bg-surface-0 flex items-center justify-center">
            {token && cameraOk ? (
              <>
                <img
                  src={`/video?token=${encodeURIComponent(token)}`}
                  alt="Live robot camera feed"
                  className="w-full h-full object-contain"
                />
                <canvas
                  ref={canvasRef}
                  width={640}
                  height={360}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />
              </>
            ) : (
              <div className="flex flex-col items-center text-center gap-3 p-6">
                <VisionScanBrackets className="w-16 h-16" color="#FF453A" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#FF6961]">Camera unavailable</p>
                  <p className="text-xs text-white/45">
                    No physical camera connected. Vision-dependent tasks stay paused safely.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Detections & Target Selection */}
        <div className="apple-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-cyan-400" />
            Detections ({cameraOk ? det?.detections.length ?? 0 : 0})
          </h2>

          {!cameraOk ? (
            <p className="text-xs text-red-300">Camera stream offline.</p>
          ) : (det?.detections ?? []).length === 0 ? (
            <p className="text-xs text-slate-500">No objects detected.</p>
          ) : (
            <div className="space-y-2">
              {det?.detections.map((d, idx) => {
                const isSelected = Boolean(selectedTrackId && d.track_id === selectedTrackId);
                return (
                  <button
                    key={`${d.class_name}-${idx}`}
                    type="button"
                    disabled={!d.track_id}
                    onClick={() => setSelectedTrackId(isSelected ? null : d.track_id ?? null)}
                    className={`w-full text-left rounded-lg border px-3 py-2.5 text-xs transition ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-slate-800 bg-surface-2 text-slate-200 hover:border-slate-600'
                    } ${!d.track_id ? 'cursor-default' : ''}`}
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span className="capitalize">{d.class_name}</span>
                      <span className="font-mono text-cyan-300">{(d.confidence * 100).toFixed(0)}%</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 flex justify-between">
                      <span>{d.track_id ? `Track ID: ${d.track_id}` : 'Untracked'}</span>
                      {d.track_id && <span>{isSelected ? 'Selected' : 'Select'}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {selectedTrackId && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-950/30 p-2.5 text-[11px] text-amber-200">
              Target <strong>{selectedTrackId}</strong> selected. Supervised person-follow execution is scheduled for Phase 3.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
