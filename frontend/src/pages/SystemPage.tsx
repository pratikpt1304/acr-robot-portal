import React, { useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import { LogTable } from '../components/LogTable';
import { StatCard } from '../components/StatCard';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';
import type { EventRecord } from '../lib/types';

export const SystemPage: React.FC = () => {
  const sys = useRobotStore((s) => s.telemetry?.system);
  const [level, setLevel] = useState('all');
  const [logs, setLogs] = useState<EventRecord[]>([]);

  useEffect(() => {
    const load = () => {
      api.getLogs(level, 100).then(setLogs).catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 4000);
    return () => window.clearInterval(timer);
  }, [level]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">System</h1>
        <p className="text-xs text-slate-400">
          Host compute metrics, service health, and filterable SQLite event logs.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="CPU Temperature"
          value={sys?.cpu_temp_c.value !== null && sys?.cpu_temp_c.value !== undefined ? sys.cpu_temp_c.value.toFixed(1) : 'Unavailable'}
          unit={sys?.cpu_temp_c.value !== null && sys?.cpu_temp_c.value !== undefined ? '°C' : undefined}
          icon={<Cpu className="w-3.5 h-3.5" />}
        />
        <StatCard
          label="CPU Load"
          value={sys?.cpu_load_pct.value !== null && sys?.cpu_load_pct.value !== undefined ? sys.cpu_load_pct.value.toFixed(1) : 'Unavailable'}
          unit={sys?.cpu_load_pct.value !== null && sys?.cpu_load_pct.value !== undefined ? '%' : undefined}
        />
        <StatCard
          label="Memory Used"
          value={sys?.memory_used_pct.value !== null && sys?.memory_used_pct.value !== undefined ? sys.memory_used_pct.value.toFixed(1) : 'Unavailable'}
          unit={sys?.memory_used_pct.value !== null && sys?.memory_used_pct.value !== undefined ? '%' : undefined}
        />
        <StatCard
          label="Storage Used"
          value={sys?.storage_used_pct.value !== null && sys?.storage_used_pct.value !== undefined ? sys.storage_used_pct.value.toFixed(1) : 'Unavailable'}
          unit={sys?.storage_used_pct.value !== null && sys?.storage_used_pct.value !== undefined ? '%' : undefined}
          subtext={`Version: ${sys?.software_version ?? '—'}`}
        />
      </div>

      {/* Services */}
      <div className="apple-card p-6 space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">Service Status</h2>
        {(sys?.services ?? []).length === 0 ? (
          <p className="text-xs text-white/45">No backend connected — service health is unavailable.</p>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(sys?.services ?? []).map((svc) => (
            <div key={svc.name} className="rounded-lg bg-surface-2 border border-slate-800 p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-slate-100 uppercase">{svc.name}</span>
                <span
                  className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                    svc.status === 'online'
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                      : svc.status === 'stub'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-red-500/15 text-red-300 border-red-500/30'
                  }`}
                >
                  {svc.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{svc.detail}</p>
            </div>
          ))}
        </div>
        )}
      </div>

      {/* Logs */}
      <div className="apple-card p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-200">Event Logs</h2>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-lg bg-surface-2 border border-slate-700 px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All levels</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
            <option value="safety">Safety</option>
          </select>
        </div>
        <LogTable events={logs} />
      </div>
    </div>
  );
};
