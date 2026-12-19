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
          Authority: {modes.find((m) => m.id === mode)?.authority}
        </span>
      </div>
      {/* Apple Liquid Glass Segmented Control */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl apple-subcard">
        {modes.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelect(m.id)}
              className={`min-h-[44px] rounded-xl px-3 py-2 flex items-center justify-center gap-2 text-sm font-medium ${
                active
                  ? 'apple-btn-primary'
                  : 'apple-btn text-white/70 border-transparent shadow-none'
              }`}
            >
              {m.icon}
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
