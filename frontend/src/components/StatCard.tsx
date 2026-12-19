import React from 'react';

interface StatCardProps {
  label: string;
  value: string;
  unit?: string;
  badge?: string;
  badgeTone?: 'ok' | 'warn' | 'danger' | 'neutral';
  subtext?: string;
  icon?: React.ReactNode;
}

const badgeStyles: Record<string, string> = {
  ok: 'bg-[#0A84FF]/15 text-[#64B5FF] border-[#0A84FF]/25',
  warn: 'bg-[#FF9F0A]/15 text-[#FFB340] border-[#FF9F0A]/25',
  danger: 'bg-[#FF453A]/15 text-[#FF6961] border-[#FF453A]/30',
  neutral: 'bg-white/[0.08] text-white/70 border-white/10',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  unit,
  badge,
  badgeTone = 'neutral',
  subtext,
  icon,
}) => {
  return (
    <div className="apple-card p-5 flex flex-col gap-2.5 transition hover:border-white/15">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-white/50 flex items-center gap-1.5">
          {icon}
          {label}
        </span>
        {badge && (
          <span className={`text-[10px] font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full border ${badgeStyles[badgeTone]}`}>
            {badge}
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-[28px] leading-tight font-semibold tracking-tight tabular-nums text-[#f5f5f7]">
          {value}
        </span>
        {unit && <span className="text-sm font-medium text-white/45">{unit}</span>}
      </div>
      {subtext && <p className="text-xs text-white/50">{subtext}</p>}
    </div>
  );
};
