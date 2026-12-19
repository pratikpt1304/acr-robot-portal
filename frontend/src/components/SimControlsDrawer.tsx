import React, { useEffect } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';
import type { MotorId, SimFaultsState } from '../lib/types';

export const SimControlsDrawer: React.FC = () => {
  const open = useRobotStore((s) => s.simDrawerOpen);
  const setOpen = useRobotStore((s) => s.setSimDrawerOpen);
  const faults = useRobotStore((s) => s.simFaults);
  const setFaults = useRobotStore((s) => s.setSimFaults);
  const simulationMode = useRobotStore((s) => s.robotStatus?.simulation_mode ?? true);

  useEffect(() => {
    if (open && simulationMode) {
      api.getSimFaults().then(setFaults).catch(() => {});
    }
  }, [open, simulationMode, setFaults]);

  if (!open || !simulationMode) return null;

  const update = async (patch: Partial<SimFaultsState>) => {
    const next = await api.updateSimFaults(patch);
    setFaults(next);
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-80 max-w-full bg-[#121216]/90 backdrop-blur-2xl border-l border-white/10 shadow-2xl flex flex-col">
      <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2 text-white font-semibold text-sm">
          <SlidersHorizontal className="w-4 h-4 text-[#0A84FF]" />
          <span>Simulation Controls</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="p-1.5 rounded-full hover:bg-white/10 text-white/50 hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!faults ? (
        <div className="p-5 text-sm text-white/50">Loading simulation state…</div>
      ) : (
        <div className="p-5 space-y-6 overflow-y-auto text-sm">
          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <label className="text-white/80 font-medium text-xs">Front Obstacle Distance</label>
              <span
                className={`font-semibold tabular-nums text-xs ${
                  faults.obstacle_distance_cm !== null && faults.obstacle_distance_cm < 35
                    ? 'text-[#FF453A]'
                    : 'text-white/60'
                }`}
              >
                {faults.obstacle_distance_cm !== null ? `${faults.obstacle_distance_cm.toFixed(0)} cm` : 'Unavailable'}
              </span>
            </div>
            <p className="text-[11px] text-white/40">No fake distance data emitted. Interlock activates when a real sensor reports &lt; 35 cm.</p>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/45 block pl-1">
              Fault Injection
            </span>
            {[
              { key: 'camera_lost' as const, label: 'Camera Loss' },
              { key: 'battery_sensor_lost' as const, label: 'Battery Sensor Loss' },
              { key: 'distance_sensor_lost' as const, label: 'Distance Sensor Loss' },
              { key: 'imu_sensor_lost' as const, label: 'IMU Sensor Loss' },
              { key: 'network_drop' as const, label: 'Network Drop (Watchdog)' },
              { key: 'motor_temp_available' as const, label: 'Motor Temp Sensors' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 apple-subcard px-3.5 py-2.5 cursor-pointer hover:bg-white/[0.07] transition"
              >
                <span className="text-xs font-medium text-white/85">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(faults[item.key])}
                  onChange={(e) => update({ [item.key]: e.target.checked })}
                  className="accent-[#0A84FF] w-4 h-4 rounded"
                />
              </label>
            ))}
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-white/45 block pl-1">
              Inject Motor Stall
            </label>
            <select
              value={faults.motor_stall_id ?? ''}
              onChange={(e) =>
                update({ motor_stall_id: (e.target.value || null) as MotorId | null })
              }
              className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#0A84FF]"
            >
              <option value="" className="bg-[#141418]">None</option>
              <option value="FL" className="bg-[#141418]">Front Left (FL)</option>
              <option value="FR" className="bg-[#141418]">Front Right (FR)</option>
              <option value="RL" className="bg-[#141418]">Rear Left (RL)</option>
              <option value="RR" className="bg-[#141418]">Rear Right (RR)</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
