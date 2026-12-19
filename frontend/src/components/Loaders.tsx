import React from 'react';

interface LoaderProps {
  className?: string;
  color?: string;
}

/** 01/RINGS — Orbit spinner (great for login/action busy states) */
export const OrbitLoader: React.FC<LoaderProps> = ({ className = 'w-5 h-5', color = 'currentColor' }) => (
  <svg className={`${className} animate-spin`} viewBox="0 0 32 32" fill="none">
    <circle cx="16" cy="16" r="12" stroke={color} strokeOpacity="0.2" strokeWidth="2.5" />
    <path
      d="M16 4a12 12 0 0 1 12 12"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
    />
  </svg>
);

/** 01/RINGS — Dual arc counter-rotating spinner */
export const DualArcLoader: React.FC<LoaderProps> = ({ className = 'w-7 h-7', color = '#0A84FF' }) => (
  <svg className={className} viewBox="0 0 36 36" fill="none">
    <path
      d="M18 4a14 14 0 0 1 14 14"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      style={{ transformOrigin: '18px 18px', animation: 'spin 1.1s linear infinite' }}
    />
    <path
      d="M18 9a9 9 0 0 1 9 9"
      stroke={color}
      strokeOpacity="0.55"
      strokeWidth="2"
      strokeLinecap="round"
      style={{ transformOrigin: '18px 18px', animation: 'spin 0.8s linear infinite reverse' }}
    />
  </svg>
);

/** 01/RINGS — Classic Apple-style 12-segment spinner */
export const SegmentSpinner: React.FC<LoaderProps> = ({ className = 'w-5 h-5', color = 'currentColor' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none">
    {Array.from({ length: 12 }).map((_, i) => (
      <line
        key={i}
        x1="12"
        y1="3"
        x2="12"
        y2="6.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        opacity={(i + 1) / 12}
        transform={`rotate(${i * 30} 12 12)`}
        style={{
          animation: 'loader-seg-fade 1s linear infinite',
          animationDelay: `${-(12 - i) * 0.083}s`,
        }}
      />
    ))}
  </svg>
);

/** 02/DOTS — Smooth bouncing dots */
export const BounceDots: React.FC<LoaderProps> = ({ color = '#64B5FF' }) => (
  <span className="inline-flex items-center gap-1" aria-label="Loading">
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className="w-1.5 h-1.5 rounded-full"
        style={{
          backgroundColor: color,
          animation: 'loader-dot-bounce 0.9s ease-in-out infinite',
          animationDelay: `${i * 0.14}s`,
        }}
      />
    ))}
  </span>
);

/** 03/SIGNAL — Animated AI Voice/Thinking Equalizer Wave */
export const WaveEqualizer: React.FC<{ active?: boolean; color?: string }> = ({
  active = true,
  color = '#0A84FF',
}) => (
  <span className="inline-flex items-end gap-[3px] h-4" aria-hidden="true">
    {[0.45, 0.9, 0.65, 1.0, 0.55].map((h, i) => (
      <span
        key={i}
        className="w-[3px] rounded-full transition-all duration-200"
        style={{
          backgroundColor: color,
          height: active ? `${Math.round(h * 14)}px` : '4px',
          animation: active ? 'loader-wave 0.9s ease-in-out infinite' : 'none',
          animationDelay: `${i * 0.11}s`,
        }}
      />
    ))}
  </span>
);

/** 03/SIGNAL — Minimalist Scanner Frame (for Camera / Radar awaiting feed) */
export const ScanLoader: React.FC<LoaderProps> = ({ className = 'w-14 h-14', color = '#0A84FF' }) => (
  <div className={`relative ${className} rounded-xl border border-white/20 overflow-hidden`}>
    <div
      className="absolute inset-x-1 h-[2px] rounded-full"
      style={{
        backgroundColor: color,
        boxShadow: `0 0 10px ${color}`,
        animation: 'loader-scan 1.8s ease-in-out infinite',
      }}
    />
  </div>
);

/** 03/SIGNAL — Concentric Beacon Pulse */
export const BeaconPulse: React.FC<{ color?: string }> = ({ color = '#0A84FF' }) => (
  <span className="relative inline-flex w-3 h-3 items-center justify-center">
    <span
      className="absolute inset-0 rounded-full animate-ping opacity-60"
      style={{ backgroundColor: color }}
    />
    <span className="relative w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
  </span>
);

/** 04/AI — Pulsing 4-point Sparkle */
export const SparklePulse: React.FC<LoaderProps> = ({ className = 'w-5 h-5', color = '#64B5FF' }) => (
  <svg className={`${className} animate-sparkle`} viewBox="0 0 24 24" fill={color}>
    <path d="M12 2c.3 5.2 4.8 9.7 10 10-5.2.3-9.7 4.8-10 10-.3-5.2-4.8-9.7-10-10 5.2-.3 9.7-4.8 10-10Z" />
  </svg>
);

/** 04/AI — Animated Neural Network Node Graph */
export const NeuralMesh: React.FC<LoaderProps> = ({ className = 'w-14 h-12', color = '#0A84FF' }) => (
  <svg className={className} viewBox="0 0 64 48" fill="none">
    <g stroke={color} strokeOpacity="0.35" strokeWidth="1.2">
      <line x1="12" y1="12" x2="32" y2="24" />
      <line x1="12" y1="36" x2="32" y2="24" />
      <line x1="32" y1="24" x2="52" y2="12" />
      <line x1="32" y1="24" x2="52" y2="36" />
      <line x1="12" y1="12" x2="32" y2="8" />
      <line x1="32" y1="8" x2="52" y2="12" />
      <line x1="12" y1="36" x2="32" y2="40" />
      <line x1="32" y1="40" x2="52" y2="36" />
    </g>
    {[
      [12, 12, 0],
      [12, 36, 0.25],
      [32, 8, 0.45],
      [32, 24, 0.15],
      [32, 40, 0.65],
      [52, 12, 0.35],
      [52, 36, 0.55],
    ].map(([cx, cy, delay], i) => (
      <circle
        key={i}
        cx={cx}
        cy={cy}
        r={i === 3 ? 3.5 : 2.5}
        fill={color}
        style={{
          transformOrigin: `${cx}px ${cy}px`,
          animation: 'ui-node-pulse 2s ease-in-out infinite',
          animationDelay: `${delay}s`,
        }}
      />
    ))}
  </svg>
);

/** 04/AI — Corner-bracket Vision Scan Frame */
export const VisionScanBrackets: React.FC<LoaderProps> = ({ className = 'w-16 h-16', color = '#64D2FF' }) => (
  <svg className={`${className} animate-bracket-breathe`} viewBox="0 0 64 64" fill="none">
    <path d="M10 22V12a2 2 0 0 1 2-2h10" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    <path d="M42 10h10a2 2 0 0 1 2 2v10" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    <path d="M54 42v10a2 2 0 0 1-2 2H42" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    <path d="M22 54H12a2 2 0 0 1-2-2V42" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="32" cy="27" r="6" stroke={color} strokeWidth="2" opacity="0.85" />
    <path d="M20 44c2.5-5.5 7-8 12-8s9.5 2.5 12 8" stroke={color} strokeWidth="2" strokeLinecap="round" opacity="0.85" />
  </svg>
);

/** 01/LOADERS — Smooth Figure-8 Infinity Trace */
export const InfinityLoader: React.FC<LoaderProps> = ({ className = 'w-12 h-6', color = '#64B5FF' }) => (
  <svg className={className} viewBox="0 0 64 32" fill="none">
    <path
      d="M16 24c-6 0-10-3.5-10-8s4-8 10-8c7 0 11 8 16 8s9-8 16-8c6 0 10 3.5 10 8s-4 8-10 8c-7 0-11-8-16-8s-9 8-16 8Z"
      stroke={color}
      strokeOpacity="0.2"
      strokeWidth="2.5"
    />
    <path
      d="M16 24c-6 0-10-3.5-10-8s4-8 10-8c7 0 11 8 16 8s9-8 16-8c6 0 10 3.5 10 8s-4 8-10 8c-7 0-11-8-16-8s-9 8-16 8Z"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="18 30"
      style={{ animation: 'ui-dash-flow 1.4s linear infinite' }}
    />
  </svg>
);

/** 05/MEDIA — Rotating Camera Aperture */
export const ApertureSpinner: React.FC<LoaderProps> = ({ className = 'w-5 h-5', color = '#64D2FF' }) => (
  <svg className={`${className}`} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" style={{ animation: 'spin 6s linear infinite' }}>
    <circle cx="12" cy="12" r="9.5" />
    <line x1="14.31" y1="8" x2="20.05" y2="17.94" />
    <line x1="9.69" y1="8" x2="21.17" y2="8" />
    <line x1="7.38" y1="12" x2="13.12" y2="2.06" />
    <line x1="9.69" y1="16" x2="3.95" y2="6.06" />
    <line x1="14.31" y1="16" x2="2.83" y2="16" />
    <line x1="16.62" y1="12" x2="10.88" y2="21.94" />
  </svg>
);
