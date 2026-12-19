import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Gauge } from 'lucide-react';
import { DPad } from '../components/DPad';
import { Joystick } from '../components/Joystick';
import { ModeSelector } from '../components/ModeSelector';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';
import { sendDriveHeartbeat } from '../lib/ws';

export const DrivePage: React.FC = () => {
  const status = useRobotStore((s) => s.robotStatus);
  const setRobotStatus = useRobotStore((s) => s.setRobotStatus);
  const setLastSafetyAlert = useRobotStore((s) => s.setLastSafetyAlert);

  const serverMaxPct = Math.round((status?.max_speed ?? 0.3) * 100);
  const [speedPct, setSpeedPct] = useState(20);
  const [activeDir, setActiveDir] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);

  const holdTimerRef = useRef<number | null>(null);
  const vectorRef = useRef<{ lin: number; ang: number } | null>(null);

  const currentMode = status?.mode ?? 'manual';
  const disabled = Boolean(status?.estop_latched) || currentMode !== 'manual';

  const sendStop = useCallback(async () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    vectorRef.current = null;
    setActiveDir(null);
    try {
      const res = await api.stop('ui_release');
      setRobotStatus(res.state);
    } catch {
      // ignore
    }
  }, [setRobotStatus]);

  const sendVector = useCallback(
    async (linNorm: number, angNorm: number) => {
      const maxLin = Math.min(speedPct / 100, status?.max_speed ?? 0.3);
      const lin = Number((linNorm * maxLin).toFixed(3));
      const ang = Number((angNorm * 0.5).toFixed(3));
      sendDriveHeartbeat();
      try {
        const res = await api.drive(lin, ang, 450);
        setRobotStatus(res.state);
        if (!res.approved && res.reason) {
          setLastFeedback(res.reason);
          setLastSafetyAlert(res.reason);
        } else {
          setLastFeedback(null);
        }
      } catch (err) {
        setLastFeedback(err instanceof Error ? err.message : 'Drive error');
      }
    },
    [speedPct, status?.max_speed, setRobotStatus, setLastSafetyAlert],
  );

  const startHold = useCallback(
    (dir: string, linNorm: number, angNorm: number) => {
      if (disabled) return;
      if (holdTimerRef.current !== null) window.clearInterval(holdTimerRef.current);
      setActiveDir(dir);
      vectorRef.current = { lin: linNorm, ang: angNorm };
      void sendVector(linNorm, angNorm);
      // Renew command & heartbeat every 200 ms (< 500 ms watchdog)
      holdTimerRef.current = window.setInterval(() => {
        if (vectorRef.current) {
          void sendVector(vectorRef.current.lin, vectorRef.current.ang);
        }
      }, 200);
    },
    [disabled, sendVector],
  );

  // Keyboard WASD / Arrow support
  useEffect(() => {
    const keyMap: Record<string, [string, number, number]> = {
      w: ['fwd', 1, 0],
      arrowup: ['fwd', 1, 0],
      s: ['rev', -1, 0],
      arrowdown: ['rev', -1, 0],
      a: ['left', 0, -1],
      arrowleft: ['left', 0, -1],
      d: ['right', 0, 1],
      arrowright: ['right', 0, 1],
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === ' ') {
        e.preventDefault();
        void sendStop();
        return;
      }
      const mapped = keyMap[key];
      if (mapped && !e.repeat && !disabled) {
        e.preventDefault();
        startHold(mapped[0], mapped[1], mapped[2]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (keyMap[key]) {
        void sendStop();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (holdTimerRef.current !== null) window.clearInterval(holdTimerRef.current);
    };
  }, [disabled, startHold, sendStop]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Drive Control</h1>
        <p className="text-xs text-slate-400">
          Hold to move; releasing stops immediately. Watchdog stops motion within 500 ms if heartbeats cease.
        </p>
      </div>

      <div className="apple-card p-6 space-y-5">
        <ModeSelector />

        {status?.estop_latched && (
          <div className="rounded-lg border border-red-500/40 bg-red-950/50 p-3 text-xs text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
            <span>E-stop is latched. Use Reset E-Stop in the top bar before driving.</span>
          </div>
        )}

        {currentMode !== 'manual' && !status?.estop_latched && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>Manual UI drive is disabled while in <strong>{currentMode}</strong> mode. Switch to Manual to drive.</span>
          </div>
        )}

        {lastFeedback && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
            {lastFeedback}
          </div>
        )}

        {/* Speed Cap Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label className="text-slate-300 font-medium flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-cyan-400" />
              Speed Limit (server capped at {serverMaxPct}%)
            </label>
            <span className="font-mono text-cyan-300 tabular-nums">{Math.min(speedPct, serverMaxPct)}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={serverMaxPct}
            value={Math.min(speedPct, serverMaxPct)}
            onChange={(e) => setSpeedPct(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="apple-card p-6 space-y-4">
          <div className="text-center">
            <h2 className="text-sm font-semibold text-white">Directional Pad</h2>
            <p className="text-[11px] text-white/45">Keyboard: W A S D / Arrows · Space to Stop</p>
          </div>
          <DPad
            activeDirection={activeDir}
            onStart={startHold}
            onStop={() => void sendStop()}
            disabled={disabled}
          />
        </div>

        <div className="apple-card p-6 space-y-4">
          <div className="text-center">
            <h2 className="text-sm font-semibold text-slate-200">Touch Joystick</h2>
            <p className="text-[11px] text-slate-500">Drag to drive proportionally; release to stop</p>
          </div>
          <Joystick
            disabled={disabled}
            onVector={(lin, ang) => {
              vectorRef.current = { lin, ang };
              if (holdTimerRef.current === null) {
                holdTimerRef.current = window.setInterval(() => {
                  if (vectorRef.current) {
                    void sendVector(vectorRef.current.lin, vectorRef.current.ang);
                  }
                }, 200);
              }
              void sendVector(lin, ang);
            }}
            onStop={() => void sendStop()}
          />
        </div>
      </div>

      <div className="apple-card p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div>
          <span className="text-slate-500 block">Linear Cmd</span>
          <span className="font-mono text-slate-100 tabular-nums">{(status?.commanded_linear ?? 0).toFixed(3)}</span>
        </div>
        <div>
          <span className="text-slate-500 block">Angular Cmd</span>
          <span className="font-mono text-slate-100 tabular-nums">{(status?.commanded_angular ?? 0).toFixed(3)}</span>
        </div>
        <div>
          <span className="text-slate-500 block">Front Obstacle</span>
          <span className={`font-mono tabular-nums ${status?.obstacle_blocked ? 'text-red-400' : 'text-cyan-300'}`}>
            {status?.obstacle_distance_cm !== null && status?.obstacle_distance_cm !== undefined
              ? `${status.obstacle_distance_cm.toFixed(1)} cm`
              : 'Unavailable'}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">Watchdog</span>
          <span className={`font-mono ${status?.watchdog_active ? 'text-amber-300' : 'text-slate-300'}`}>
            {status?.watchdog_active ? 'TRIGGERED' : 'ARMED'}
          </span>
        </div>
      </div>
    </div>
  );
};
