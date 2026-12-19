import React, { useState } from 'react';
import { OctagonAlert, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';

export const EStopButton: React.FC = () => {
  const estopLatched = useRobotStore((s) => s.robotStatus?.estop_latched ?? false);
  const setRobotStatus = useRobotStore((s) => s.setRobotStatus);
  const setLastSafetyAlert = useRobotStore((s) => s.setLastSafetyAlert);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleEStop = async () => {
    setBusy(true);
    try {
      const res = await api.estop('topbar_estop_button');
      setRobotStatus(res.state);
      setLastSafetyAlert('E-STOP LATCHED via top bar');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    try {
      const res = await api.resetEstop();
      setRobotStatus(res.state);
      setLastSafetyAlert(null);
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        {estopLatched && (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="h-9 px-3.5 rounded-full apple-btn-warn text-xs font-semibold flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={handleEStop}
          className={`h-9 px-4 rounded-full apple-btn-danger font-semibold tracking-wide text-xs flex items-center gap-1.5 ${
            estopLatched ? 'animate-pulse ring-2 ring-[#FF453A]/60' : ''
          }`}
        >
          <OctagonAlert className="w-3.5 h-3.5" />
          <span>{estopLatched ? 'E-STOPPED' : 'E-STOP'}</span>
        </button>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="w-full max-w-sm apple-card p-6 space-y-4">
            <h3 className="text-lg font-semibold tracking-tight text-white">Reset Emergency Stop?</h3>
            <p className="text-sm text-white/65 leading-relaxed">
              Confirm the area around the robot is clear before re-enabling motion. The robot will stay stopped until you issue a new command.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/15 text-white/90 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleReset}
                className="px-4 py-2 rounded-full text-sm font-semibold bg-[#FF9F0A] hover:bg-[#ffb340] text-black transition"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
