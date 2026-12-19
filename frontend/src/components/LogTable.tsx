import React from 'react';
import type { EventRecord } from '../lib/types';

const levelColors: Record<EventRecord['level'], string> = {
  info: 'text-[#64B5FF] bg-[#0A84FF]/15 border-[#0A84FF]/25',
  warning: 'text-[#FFB340] bg-[#FF9F0A]/15 border-[#FF9F0A]/25',
  error: 'text-[#FF6961] bg-[#FF453A]/15 border-[#FF453A]/25',
  safety: 'text-[#ffb4ae] bg-[#FF453A]/20 border-[#FF453A]/35',
};

export const LogTable: React.FC<{ events: EventRecord[]; emptyText?: string }> = ({
  events,
  emptyText = 'No events recorded yet.',
}) => {
  if (events.length === 0) {
    return <p className="text-sm text-white/40 py-4">{emptyText}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-white/[0.08] text-white/45 font-medium">
            <th className="py-2.5 pr-3">Time</th>
            <th className="py-2.5 pr-3">Level</th>
            <th className="py-2.5 pr-3">Category</th>
            <th className="py-2.5">Message</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06]">
          {events.map((ev) => (
            <tr key={ev.id} className="hover:bg-white/[0.03] transition">
              <td className="py-2.5 pr-3 font-mono text-white/45 whitespace-nowrap tabular-nums">
                {new Date(ev.timestamp * 1000).toLocaleTimeString()}
              </td>
              <td className="py-2.5 pr-3 whitespace-nowrap">
                <span className={`px-2.5 py-0.5 rounded-full border uppercase text-[10px] font-semibold ${levelColors[ev.level]}`}>
                  {ev.level}
                </span>
              </td>
              <td className="py-2.5 pr-3 font-mono text-white/65 whitespace-nowrap">{ev.category}</td>
              <td className="py-2.5 text-white/85">{ev.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
