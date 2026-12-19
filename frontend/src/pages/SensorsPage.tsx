import React from 'react';
import { Radar } from 'lucide-react';
import { useRobotStore } from '../lib/store';

export const SensorsPage: React.FC = () => {
  const sensors = useRobotStore((s) => s.telemetry?.sensors);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Sensors</h1>
        <p className="text-xs text-slate-400">Distance sensors, IMU orientation, and hardware health status.</p>
      </div>

      {/* Distance Bars */}
      <div className="apple-card p-6 space-y-4">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <Radar className="w-4 h-4 text-cyan-400" />
          Obstacle Distance Sensors
        </h2>
        {(sensors?.distances ?? []).length === 0 ? (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="uppercase font-medium text-white/60">Front sensor</span>
              <span className="font-mono text-white/45">Unavailable</span>
            </div>
            <div className="h-3 rounded-full bg-white/[0.06] overflow-hidden border border-white/[0.08]" />
            <p className="text-[11px] text-white/40">No distance sensor connected. Interlock triggers below 35 cm when connected.</p>
          </div>
        ) : (
          (sensors?.distances ?? []).map((d) => {
            const val = d.distance_cm.value;
            const pct = val !== null ? Math.min(100, (val / 200) * 100) : 0;
            const danger = val !== null && val < d.threshold_cm;
            return (
              <div key={d.name} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="uppercase font-medium text-slate-300">{d.name} sensor</span>
                  <span className={`font-mono tabular-nums ${danger ? 'text-red-400' : 'text-cyan-300'}`}>
                    {val !== null ? `${val.toFixed(1)} cm` : 'Unavailable'}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-surface-2 overflow-hidden border border-slate-800">
                  <div
                    className={`h-full transition-all duration-150 ${danger ? 'bg-red-500' : 'bg-cyan-500'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">Interlock stop threshold: {d.threshold_cm} cm</p>
              </div>
            );
          })
        )}
      </div>

      {/* IMU */}
      <div className="apple-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">IMU Orientation</h2>
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border border-slate-700 bg-surface-2 text-slate-300">
            {sensors?.imu.status ?? 'unavailable'}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            { label: 'Roll', r: sensors?.imu.roll_deg },
            { label: 'Pitch', r: sensors?.imu.pitch_deg },
            { label: 'Yaw', r: sensors?.imu.yaw_deg },
          ].map((axis) => (
            <div key={axis.label} className="rounded-lg bg-surface-2 p-3 border border-slate-800/60">
              <span className="text-xs text-slate-400 block">{axis.label}</span>
              <span className="text-xl font-mono text-slate-100 tabular-nums">
                {axis.r?.value !== null && axis.r?.value !== undefined ? `${axis.r.value.toFixed(1)}°` : 'Unavailable'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Health Summary Table */}
      <div className="apple-card p-6 space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">Sensor Health Summary</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                <th className="py-2 pr-4">Subsystem</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              <tr>
                <td className="py-2.5 pr-4 text-white/85">Wheel Encoders</td>
                <td className={`py-2.5 pr-4 font-mono uppercase ${sensors?.encoders_status === 'ok' ? 'text-[#30D158]' : 'text-white/45'}`}>
                  {sensors?.encoders_status ?? 'unavailable'}
                </td>
                <td className="py-2.5 text-white/50">
                  {sensors?.encoders_status === 'ok' ? 'Used for RPM & stall comparison' : 'No encoder hardware connected'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-white/85">Forward Camera</td>
                <td className={`py-2.5 pr-4 font-mono uppercase ${sensors?.camera_status === 'ok' ? 'text-[#30D158]' : 'text-white/45'}`}>
                  {sensors?.camera_status ?? 'unavailable'}
                </td>
                <td className="py-2.5 text-white/50">
                  {sensors?.camera_status === 'ok' ? 'Live camera stream active' : 'No physical camera connected'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-white/85">IMU</td>
                <td className={`py-2.5 pr-4 font-mono uppercase ${sensors?.imu.status === 'ok' ? 'text-[#30D158]' : 'text-white/45'}`}>
                  {sensors?.imu.status ?? 'unavailable'}
                </td>
                <td className="py-2.5 text-white/50">
                  {sensors?.imu.status === 'ok' ? 'Roll / pitch / yaw active' : 'No IMU hardware connected'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
