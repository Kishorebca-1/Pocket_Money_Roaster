import { useEffect } from 'react';
import { Flame, X } from 'lucide-react';
import type { AiExpenseAnalysis } from '@pocket-roast/shared';

interface RoastPopupProps {
  analysis: AiExpenseAnalysis | null;
  onClose: () => void;
}

export function RoastPopup({ analysis, onClose }: RoastPopupProps): JSX.Element | null {
  useEffect(() => {
    if (!analysis) return;

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [analysis, onClose]);

  if (!analysis) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Pocket Roast AI"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl border border-sun-300/60 bg-white p-6 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close roast popup"
          className="absolute right-4 top-4 rounded-full p-1.5 text-navy-400 transition-colors hover:bg-navy-50 hover:text-navy-700"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sun-100 text-sun-700">
            <Flame className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sun-700">Pocket Roast AI</p>
            <h2 className="font-display text-lg font-bold text-navy-950">Reality Check</h2>
          </div>
        </div>

        <p className="mt-5 font-display text-xl font-semibold leading-snug text-navy-950 sm:text-2xl">
          “{analysis.roast}”
        </p>

        <div className="mt-6 flex items-center justify-between gap-3 text-xs text-navy-400">
          <span>Tap Continue or press Esc</span>
          <button type="button" onClick={onClose} className="btn-primary btn-sm">
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
