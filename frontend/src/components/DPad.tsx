import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Square } from 'lucide-react';

interface DPadProps {
  activeDirection: string | null;
  onStart: (dir: string, linear: number, angular: number) => void;
  onStop: () => void;
  disabled?: boolean;
}

export const DPad: React.FC<DPadProps> = ({ activeDirection, onStart, onStop, disabled }) => {
  const btnClass = (id: string, isStop = false) =>
    `min-h-[62px] min-w-[62px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold select-none touch-none ${
      disabled
        ? 'opacity-35 cursor-not-allowed apple-subcard text-white/40'
        : isStop
          ? 'apple-btn-danger'
          : activeDirection === id
            ? 'apple-btn-primary scale-95'
            : 'apple-btn text-white/90'
    }`;

  const bindHold = (id: string, lin: number, ang: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      if (!disabled) onStart(id, lin, ang);
    },
    onPointerUp: () => onStop(),
    onPointerLeave: () => {
      if (activeDirection === id) onStop();
    },
    onPointerCancel: () => onStop(),
  });

  return (
    <div className="grid grid-cols-3 gap-3 w-[220px] mx-auto">
      <div />
      <button type="button" disabled={disabled} className={btnClass('fwd')} {...bindHold('fwd', 1, 0)}>
        <ArrowUp className="w-5 h-5" />
        <span>FWD</span>
      </button>
      <div />

      <button type="button" disabled={disabled} className={btnClass('left')} {...bindHold('left', 0, -1)}>
        <ArrowLeft className="w-5 h-5" />
        <span>LEFT</span>
      </button>
      <button type="button" className={btnClass('stop', true)} onClick={onStop}>
        <Square className="w-4 h-4 fill-current" />
        <span>STOP</span>
      </button>
      <button type="button" disabled={disabled} className={btnClass('right')} {...bindHold('right', 0, 1)}>
        <ArrowRight className="w-5 h-5" />
        <span>RIGHT</span>
      </button>

      <div />
      <button type="button" disabled={disabled} className={btnClass('rev')} {...bindHold('rev', -1, 0)}>
        <ArrowDown className="w-5 h-5" />
        <span>REV</span>
      </button>
      <div />
    </div>
  );
};
