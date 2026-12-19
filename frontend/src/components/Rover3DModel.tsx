import React, { useRef, useState } from 'react';
import { Rotate3d } from 'lucide-react';
import { useRobotStore } from '../lib/store';

/**
 * Interactive CSS 3D Digital Twin of the 4-wheel ACR Rover.
 * Drag to orbit in 3D. Reflects only real commanded velocity & E-stop state (no fake sensor data).
 */
export const Rover3DModel: React.FC = () => {
  const status = useRobotStore((s) => s.robotStatus);
  const [rot, setRot] = useState({ x: 58, z: -28 });
  const dragRef = useRef<{ x: number; y: number; rx: number; rz: number } | null>(null);

  const moving = Boolean(status?.moving);
  const estop = Boolean(status?.estop_latched);
  const accent = estop ? '#FF453A' : moving ? '#30D158' : '#0A84FF';

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, rx: rot.x, rz: rot.z };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setRot({
      x: Math.max(25, Math.min(80, dragRef.current.rx - dy * 0.35)),
      z: dragRef.current.rz + dx * 0.45,
    });
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const wheelPositions: { id: string; top: string; left: string }[] = [
    { id: 'FL', top: '-10px', left: '-28px' },
    { id: 'FR', top: '-10px', left: '112px' },
    { id: 'RL', top: '98px', left: '-28px' },
    { id: 'RR', top: '98px', left: '112px' },
  ];

  return (
    <div className="apple-card apple-card-3d p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white/90 flex items-center gap-2">
          <Rotate3d className="w-4 h-4 text-[#0A84FF]" />
          3D Rover Digital Twin
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-white/10 bg-white/[0.06] text-white/60">
          {estop ? 'E-STOPPED' : moving ? 'COMMANDED' : 'Drag to Rotate'}
        </span>
      </div>

      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative h-56 rounded-xl border border-white/[0.08] bg-black/40 overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none"
        style={{ perspective: '900px' }}
      >
        {/* Subtle pulsing radar ring underneath the rover */}
        <div
          className="absolute w-36 h-36 rounded-full border animate-radar-pulse pointer-events-none"
          style={{ borderColor: `${accent}55` }}
        />

        {/* 3D Scene */}
        <div
          className="relative w-28 h-36 transition-transform duration-75"
          style={{
            transformStyle: 'preserve-3d',
            transform: `rotateX(${rot.x}deg) rotateZ(${rot.z}deg)`,
          }}
        >
          {/* Ground shadow */}
          <div
            className="absolute inset-0 rounded-3xl blur-xl opacity-45"
            style={{
              background: accent,
              transform: 'translateZ(-22px) scale(1.1)',
            }}
          />

          {/* Chassis Base */}
          <div
            className="absolute inset-0 rounded-3xl border border-white/25"
            style={{
              background: 'linear-gradient(145deg, rgba(255,255,255,0.22), rgba(20,24,36,0.9))',
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.4), 0 0 28px ${accent}40`,
              transform: 'translateZ(0px)',
            }}
          />

          {/* Top Deck */}
          <div
            className="absolute inset-2 rounded-2xl border border-white/30 flex flex-col items-center justify-center gap-2"
            style={{
              background: 'linear-gradient(160deg, rgba(255,255,255,0.16), rgba(10,132,255,0.14))',
              transform: 'translateZ(18px)',
            }}
          >
            {/* Front direction LED bar */}
            <div
              className="w-12 h-1.5 rounded-full"
              style={{
                background: accent,
                boxShadow: `0 0 12px ${accent}`,
              }}
            />
            {/* AI Sensor Eye */}
            <div
              className="w-9 h-9 rounded-full border-2 border-white/50 flex items-center justify-center"
              style={{
                background: `radial-gradient(circle, ${accent} 0%, #05070c 70%)`,
                boxShadow: `0 0 16px ${accent}99`,
              }}
            >
              <div className="w-2.5 h-2.5 rounded-full bg-white/90" />
            </div>
            <span className="text-[8px] font-mono tracking-widest text-white/75 uppercase">
              ACR-4W
            </span>
          </div>

          {/* Four 3D Wheels */}
          {wheelPositions.map((w) => (
            <div
              key={w.id}
              className="absolute w-7 h-12 rounded-lg border border-white/25 flex items-center justify-center"
              style={{
                top: w.top,
                left: w.left,
                background: 'linear-gradient(180deg, #27272e, #0c0c10)',
                boxShadow: `0 0 10px ${accent}33`,
                transform: 'translateZ(6px)',
              }}
            >
              <div
                className="w-4 h-7 rounded-sm border border-white/15"
                style={{
                  background: `repeating-linear-gradient(0deg, ${accent}44 0px, ${accent}44 2px, transparent 2px, transparent 6px)`,
                  animation: moving ? 'rover-wheel-spin 0.6s linear infinite' : 'none',
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-white/45 text-center">
        Interactive 3D view reflects commanded state only — no simulated sensor values.
      </p>
    </div>
  );
};
