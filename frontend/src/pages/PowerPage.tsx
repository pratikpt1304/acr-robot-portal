import React, { useEffect } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BatteryCharging } from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';

export const PowerPage: React.FC = () => {
  const telemetry = useRobotStore((s) => s.telemetry);
  const history = useRobotStore((s) => s.batteryHistory);
  const setBatteryHistory = useRobotStore((s) => s.setBatteryHistory);

  useEffect(() => {
    api.getBattery().then((d) => setBatteryHistory(d.history)).catch(() => {});
  }, [setBatteryHistory]);

  const b = telemetry?.battery;
  const chartData = history.map((p) => ({
    time: new Date(p.timestamp * 1000).toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
    voltage: p.voltage_v,
    current: p.current_a,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Power & Battery</h1>
        <p className="text-xs text-slate-400">
          State of charge is always labelled <strong>estimated</strong> based on chemistry voltage curve.
        </p>
      </div>

      {b?.low_voltage_warning && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/50 p-3 text-xs text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <span>Low battery voltage warning! Reduce load and recharge soon.</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Battery Voltage"
          value={b?.voltage_v.value !== null && b?.voltage_v.value !== undefined ? b.voltage_v.value.toFixed(2) : 'Unavailable'}
          unit={b?.voltage_v.value !== null && b?.voltage_v.value !== undefined ? 'V' : undefined}
          badge={b?.voltage_v.status.toUpperCase()}
          badgeTone={b?.voltage_v.status === 'ok' ? 'ok' : 'neutral'}
          icon={<BatteryCharging className="w-3.5 h-3.5" />}
        />
        <StatCard
          label="Total Current"
          value={b?.current_a.value !== null && b?.current_a.value !== undefined ? b.current_a.value.toFixed(2) : 'Unavailable'}
          unit={b?.current_a.value !== null && b?.current_a.value !== undefined ? 'A' : undefined}
          badge={b?.current_a.status.toUpperCase()}
          badgeTone={b?.current_a.status === 'ok' ? 'ok' : 'neutral'}
        />
        <StatCard
          label="State of Charge (Estimated)"
          value={
            b?.estimated_soc_pct.value !== null && b?.estimated_soc_pct.value !== undefined
              ? b.estimated_soc_pct.value.toFixed(1)
              : 'Unavailable'
          }
          unit={b?.estimated_soc_pct.value !== null && b?.estimated_soc_pct.value !== undefined ? '%' : undefined}
          badge="ESTIMATED"
          badgeTone={b?.estimated_soc_pct.value !== null && b?.estimated_soc_pct.value !== undefined ? 'warn' : 'neutral'}
          subtext={b?.estimated_soc_pct.note ?? 'Requires calibrated voltage/coulomb counting'}
        />
      </div>

      <div className="apple-card p-6 space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">10-Minute Voltage & Current History</h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
              <YAxis yAxisId="v" stroke="#22d3ee" fontSize={11} domain={[9, 13]} />
              <YAxis yAxisId="i" orientation="right" stroke="#f59e0b" fontSize={11} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0d121a', border: '1px solid #334155', fontSize: '12px' }}
              />
              <Line yAxisId="v" type="monotone" dataKey="voltage" name="Voltage (V)" stroke="#06b6d4" dot={false} strokeWidth={2} />
              <Line yAxisId="i" type="monotone" dataKey="current" name="Current (A)" stroke="#f59e0b" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
