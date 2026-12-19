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
