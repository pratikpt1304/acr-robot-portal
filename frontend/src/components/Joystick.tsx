import React, { useRef, useState } from 'react';

interface JoystickProps {
  onVector: (linear: number, angular: number) => void;
  onStop: () => void;
  disabled?: boolean;
}

export const Joystick: React.FC<JoystickProps> = ({ onVector, onStop, disabled }) => {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);

  const updateFromPoint = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el || disabled) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 24;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    const nx = dx / maxR;
    const ny = -dy / maxR;
    onVector(Number(ny.toFixed(2)), Number(nx.toFixed(2)));
  };

  const reset = () => {
    dragging.current = false;
    setKnob({ x: 0, y: 0 });
    onStop();
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragging.current = true;
        updateFromPoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragging.current) updateFromPoint(e.clientX, e.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      className={`relative w-44 h-44 mx-auto rounded-full touch-none select-none flex items-center justify-center apple-subcard ${
        disabled ? 'opacity-35' : ''
      }`}
    >
      <div className="absolute inset-5 rounded-full border border-white/10" />
      <div
        className="w-12 h-12 rounded-full apple-btn-primary transition-transform duration-75"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
};
