import React from 'react';
import { Bot, Hand, Mic } from 'lucide-react';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';
import type { RobotMode } from '../lib/types';

const modes: { id: RobotMode; label: string; authority: string; icon: React.ReactNode }[] = [
  { id: 'manual', label: 'Manual', authority: 'UI Controls', icon: <Hand className="w-4 h-4" /> },
  { id: 'voice', label: 'Voice', authority: 'AI Assistant', icon: <Mic className="w-4 h-4" /> },
  { id: 'autonomy', label: 'Autonomy', authority: 'Supervised Planner', icon: <Bot className="w-4 h-4" /> },
];

export const ModeSelector: React.FC = () => {
  const mode = useRobotStore((s) => s.robotStatus?.mode ?? 'manual');
  const setRobotStatus = useRobotStore((s) => s.setRobotStatus);

  const activeIndex = Math.max(0, modes.findIndex((m) => m.id === mode));

  const handleSelect = async (next: RobotMode) => {
    try {
      const res = await api.setMode(next);
      setRobotStatus(res.state);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs text-white/50">
        <span className="font-medium">Control Mode</span>
        <span className="text-[#64B5FF] font-medium">
          Authority: {modes[activeIndex]?.authority}
        </span>
      </div>

      {/* Animated Elastic Sliding Segmented Control */}
      <div className="relative grid grid-cols-3 p-1.5 rounded-2xl apple-subcard">
        {/* Gliding active liquid-glass pill */}
        <div
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 rounded-xl apple-btn-primary pointer-events-none"
          style={{
            width: 'calc((100% - 12px) / 3)',
            transform: `translateX(calc(${activeIndex} * 100%))`,
            transition: 'transform 0.36s cubic-bezier(0.34, 1.4, 0.64, 1)',
            left: '6px',
          }}
        />
        {modes.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelect(m.id)}
              className={`relative z-10 min-h-[44px] rounded-xl px-1.5 sm:px-3 py-2 flex items-center justify-center gap-1 sm:gap-2 text-xs sm:text-sm font-medium transition-colors duration-200 whitespace-nowrap ${
                active ? 'text-white' : 'text-white/60 hover:text-white/90'
              }`}
            >
              <span className="shrink-0">{m.icon}</span>
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
