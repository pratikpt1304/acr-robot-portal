import React from 'react';
import { Bot, Camera } from 'lucide-react';
import { useRobotStore } from '../lib/store';

export const CameraPlaceholderPage: React.FC = () => {
  const token = useRobotStore((s) => s.token);
  const det = useRobotStore((s) => s.detections);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <Camera className="w-5 h-5 text-cyan-400" />
            Camera (Phase 1 Stub)
          </h1>
          <p className="text-xs text-slate-400">
            Simulated MJPEG test stream active. Full OpenCV/YOLO overlay controls arrive in Phase 2.
          </p>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40">
          {det?.camera_status === 'ok' ? `${det.fps.toFixed(1)} FPS · SIM` : 'CAMERA UNAVAILABLE'}
        </span>
      </div>

      <div className="rounded-xl border border-slate-800 bg-surface-1 p-4 space-y-3">
        <div className="aspect-video max-w-3xl mx-auto rounded-lg overflow-hidden border border-slate-800 bg-surface-0 flex items-center justify-center">
          {token ? (
            <img src={`/video?token=${encodeURIComponent(token)}`} alt="Simulated camera feed" className="w-full h-full object-contain" />
          ) : (
            <span className="text-xs text-slate-500">Sign in to view stream</span>
          )}
        </div>
        <p className="text-xs text-slate-400 text-center">
          Camera detections identify visual classes only and never claim physical distance without a depth sensor.
        </p>
      </div>
    </div>
  );
};

export const AssistantPlaceholderPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
          <Bot className="w-5 h-5 text-cyan-400" />
          AI Assistant (Phase 2)
        </h1>
        <p className="text-xs text-slate-400">
          Natural-language chat, Gemini tool calling, and task planner UI are scheduled for Phase 2.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-surface-1 p-6 space-y-3">
        <h2 className="text-sm font-semibold text-cyan-300">Already Ready in Phase 1 Backend</h2>
        <ul className="text-sm text-slate-300 list-disc list-inside space-y-1">
          <li>All 8 allow-listed tools implemented and tested in <span className="font-mono text-slate-200">backend/app/tools.py</span></li>
          <li>Strict schema validation &amp; <span className="font-mono text-slate-200">SafetySupervisor</span> enforcement on every motion request</li>
          <li>Null/unavailable sensor handling (never fabricates readings)</li>
          <li>Offline <span className="font-mono text-slate-200">stop</span> command stub active at <span className="font-mono text-slate-200">POST /api/assistant/message</span></li>
        </ul>
      </div>
    </div>
  );
};
