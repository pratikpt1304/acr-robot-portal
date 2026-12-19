import React from 'react';
import { BatteryCharging, Camera, OctagonAlert, Radar, ShieldCheck, Wifi } from 'lucide-react';
import { LogTable } from '../components/LogTable';
import { ScanLoader } from '../components/Loaders';
import { Rover3DModel } from '../components/Rover3DModel';
import { StatCard } from '../components/StatCard';
import { useRobotStore } from '../lib/store';

export const OverviewPage: React.FC = () => {
  const token = useRobotStore((s) => s.token);
  const status = useRobotStore((s) => s.robotStatus);
  const telemetry = useRobotStore((s) => s.telemetry);
  const wsConnected = useRobotStore((s) => s.wsConnected);
  const pingMs = useRobotStore((s) => s.pingMs);
  const events = useRobotStore((s) => s.events);

  const battery = telemetry?.battery;
  const frontDist = telemetry?.sensors.distances.find((d) => d.name === 'front');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Overview</h1>
        <p className="text-xs text-slate-400">Live robot health, safety state, and recent activity.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Robot Hardware"
          value={!wsConnected ? 'Offline' : status?.simulation_mode ? 'Disconnected' : 'Online'}
          badge={!wsConnected ? 'OFFLINE' : status?.simulation_mode ? 'NO HARDWARE' : 'CONNECTED'}
          badgeTone={!wsConnected ? 'danger' : status?.simulation_mode ? 'warn' : 'ok'}
          icon={<Wifi className="w-3.5 h-3.5" />}
          subtext={
            !wsConnected
              ? 'Backend server unreachable'
              : status?.simulation_mode
                ? `Portal API connected${pingMs !== null ? ` (${pingMs} ms)` : ''} · No robot connected`
                : `Mode: ${status?.mode ?? '—'} · Authority: ${status?.authority ?? '—'}`
          }
        />

        <StatCard
          label="Safety / E-Stop"
          value={status?.estop_latched ? 'LATCHED' : status?.simulation_mode ? 'No Hardware' : 'Armed OK'}
          badge={
            status?.estop_latched
              ? 'STOPPED'
              : status?.obstacle_blocked
                ? 'OBSTACLE'
                : status?.simulation_mode
                  ? 'SOFTWARE ONLY'
                  : 'READY'
          }
          badgeTone={
            status?.estop_latched
              ? 'danger'
              : status?.obstacle_blocked || status?.simulation_mode
                ? 'warn'
                : 'ok'
          }
          icon={status?.estop_latched ? <OctagonAlert className="w-3.5 h-3.5 text-red-400" /> : <ShieldCheck className="w-3.5 h-3.5" />}
          subtext={status?.active_task.title ?? 'No active task'}
        />

        <StatCard
          label="Battery (Estimated)"
          value={
            battery?.estimated_soc_pct.value !== null && battery?.estimated_soc_pct.value !== undefined
              ? `${battery.estimated_soc_pct.value.toFixed(1)}`
              : 'Unavailable'
          }
          unit={battery?.estimated_soc_pct.value !== null && battery?.estimated_soc_pct.value !== undefined ? '%' : undefined}
          badge={battery?.low_voltage_warning ? 'LOW V' : battery?.voltage_v.status === 'ok' ? 'ESTIMATED' : 'UNAVAILABLE'}
          badgeTone={battery?.low_voltage_warning ? 'danger' : battery?.voltage_v.status === 'ok' ? 'warn' : 'neutral'}
          icon={<BatteryCharging className="w-3.5 h-3.5" />}
          subtext={
            battery?.voltage_v.value !== null && battery?.voltage_v.value !== undefined
              ? `${battery.voltage_v.value.toFixed(2)} V · ${battery.current_a.value?.toFixed(2) ?? '—'} A`
              : 'Battery monitor unavailable'
          }
        />

        <StatCard
          label="Front Distance"
          value={
            frontDist?.distance_cm.value !== null && frontDist?.distance_cm.value !== undefined
              ? frontDist.distance_cm.value.toFixed(1)
              : 'Unavailable'
          }
          unit={frontDist?.distance_cm.value !== null && frontDist?.distance_cm.value !== undefined ? 'cm' : undefined}
          badge={status?.obstacle_blocked ? 'BLOCKED' : frontDist?.distance_cm.status === 'ok' ? 'CLEAR' : 'OFFLINE'}
          badgeTone={status?.obstacle_blocked ? 'danger' : frontDist?.distance_cm.status === 'ok' ? 'ok' : 'neutral'}
          icon={<Radar className="w-3.5 h-3.5" />}
          subtext={`Interlock threshold: ${frontDist?.threshold_cm ?? 35} cm`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-6 gap-5">
        {/* Interactive 3D Rover Digital Twin */}
        <div className="lg:col-span-2">
          <Rover3DModel />
        </div>

        {/* Small Camera Preview */}
        <div className="lg:col-span-2 apple-card apple-card-3d p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Camera className="w-4 h-4 text-cyan-400" />
              Camera Preview
            </h2>
            <span className="text-[11px] font-mono text-slate-400">
              {status?.camera_status === 'ok' ? 'SIM FEED' : 'UNAVAILABLE'}
            </span>
          </div>
          <div className="aspect-video rounded-xl overflow-hidden border border-white/[0.08] bg-black/50 flex items-center justify-center">
            {token && status?.camera_status === 'ok' ? (
              <img
                src={`/video?token=${encodeURIComponent(token)}`}
                alt="Robot camera preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-center p-4">
                <ScanLoader className="w-12 h-9" color="#FF453A" />
                <span className="text-xs text-white/50">Camera unavailable</span>
              </div>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Visual detections do not provide physical distance measurements.
          </p>
        </div>

        {/* Last 5 Events */}
        <div className="lg:col-span-2 apple-card apple-card-3d p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">Recent Events</h2>
            <span className="text-[11px] font-mono text-slate-400">Last 5</span>
          </div>
          <LogTable events={events.slice(0, 5)} />
        </div>
      </div>
    </div>
  );
};
