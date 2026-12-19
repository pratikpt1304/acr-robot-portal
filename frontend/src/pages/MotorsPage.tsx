import React from 'react';
import { Gauge } from 'lucide-react';
import { useRobotStore } from '../lib/store';
import type { FaultKind } from '../lib/types';

const faultBadge: Record<FaultKind, { label: string; cls: string }> = {
  none: { label: 'Nominal', cls: 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/25' },
  measured_fault: { label: 'Measured Fault', cls: 'bg-[#FF453A]/15 text-[#FF6961] border-[#FF453A]/30' },
  suspected_anomaly: { label: 'Suspected Anomaly', cls: 'bg-[#FF9F0A]/15 text-[#FFB340] border-[#FF9F0A]/30' },
  unavailable: { label: 'Unavailable', cls: 'bg-white/[0.08] text-white/60 border-white/10' },
};

export const MotorsPage: React.FC = () => {
  const telemetry = useRobotStore((s) => s.telemetry);
  const motors = telemetry?.motors ?? [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight text-white">Motors</h1>
        <p className="text-sm text-white/50">
          Per-wheel telemetry distinguishing measured faults, suspected anomalies, and unavailable sensors.
        </p>
      </div>

      {motors.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(['FL', 'FR', 'RL', 'RR'] as const).map((id) => (
            <div key={id} className="apple-card apple-card-3d p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/[0.08] text-white/50 flex items-center justify-center">
                    <Gauge className="w-4 h-4" />
                  </div>
                  <span className="text-lg font-semibold tracking-tight text-white">Motor {id}</span>
                </div>
                <span className="text-[11px] font-semibold px-3 py-1 rounded-full border bg-white/[0.08] text-white/60 border-white/10">
                  Unavailable
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {['Commanded', 'Encoder RPM', 'Current', 'Temperature'].map((label) => (
                  <div key={label} className="apple-subcard p-3.5">
                    <span className="text-[11px] font-medium text-white/45 block">{label}</span>
                    <span className="text-lg font-semibold tracking-tight text-white/50 mt-0.5 block">
                      Unavailable
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {motors.map((m) => {
          const badge = faultBadge[m.fault_kind];
          return (
            <div key={m.motor_id} className="apple-card p-6 space-y-5 transition hover:border-white/15">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#0A84FF]/15 text-[#64B5FF] flex items-center justify-center">
                    <Gauge className="w-4 h-4" />
                  </div>
                  <span className="text-lg font-semibold tracking-tight text-white">Motor {m.motor_id}</span>
                </div>
                <span className={`text-[11px] font-semibold px-3 py-1 rounded-full border ${badge.cls}`}>
                  {badge.label}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="apple-subcard p-3.5">
                  <span className="text-[11px] font-medium text-white/45 block">Commanded</span>
                  <span className="text-xl font-semibold tracking-tight text-white tabular-nums mt-0.5 block">
                    {(m.commanded_speed * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="apple-subcard p-3.5">
                  <span className="text-[11px] font-medium text-white/45 block">Encoder RPM</span>
                  <span className="text-xl font-semibold tracking-tight text-[#64B5FF] tabular-nums mt-0.5 block">
                    {m.encoder_rpm.value !== null ? m.encoder_rpm.value.toFixed(1) : 'Unavailable'}
                  </span>
                </div>
                <div className="apple-subcard p-3.5">
                  <span className="text-[11px] font-medium text-white/45 block">Current</span>
                  <span className="text-xl font-semibold tracking-tight text-white tabular-nums mt-0.5 block">
                    {m.current_a.value !== null ? `${m.current_a.value.toFixed(2)} A` : 'Unavailable'}
                  </span>
                </div>
                <div className="apple-subcard p-3.5">
                  <span className="text-[11px] font-medium text-white/45 block">Temperature</span>
                  <span className="text-xl font-semibold tracking-tight text-white/75 tabular-nums mt-0.5 block">
                    {m.temperature_c.value !== null ? `${m.temperature_c.value.toFixed(1)} °C` : 'Unavailable'}
                  </span>
                </div>
              </div>

              {(m.fault_detail || m.stall_suspected || m.overcurrent) && (
                <div className="rounded-xl border border-[#FF9F0A]/30 bg-[#FF9F0A]/10 px-4 py-2.5 text-xs text-[#FFB340]">
                  {m.fault_detail || (m.stall_suspected ? 'Stall suspected' : 'Overcurrent fault')}
                </div>
              )}
            </div>
          );
        })}
        </div>
      )}
    </div>
  );
};
