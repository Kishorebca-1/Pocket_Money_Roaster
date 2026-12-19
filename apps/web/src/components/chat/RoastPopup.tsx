import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Loader2, Square, Volume2, X } from 'lucide-react';
import type { AiExpenseAnalysis, RoastMode } from '@pocket-roast/shared';
import { financeService } from '../../services/financeService';

interface RoastPopupProps {
  analysis: AiExpenseAnalysis | null;
  intensity?: RoastMode;
  onClose: () => void;
}

export function RoastPopup({ analysis, intensity, onClose }: RoastPopupProps): JSX.Element | null {
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const stopVoice = useCallback((): void => {
    requestIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setVoiceLoading(false);
    setVoicePlaying(false);
  }, []);

  const playVoice = useCallback(
    async (currentAnalysis: AiExpenseAnalysis): Promise<void> => {
      stopVoice();
      const myRequestId = requestIdRef.current;
      setVoiceLoading(true);
      setVoiceError(null);
      try {
        const blob = await financeService.getRoastVoice(currentAnalysis.roast, {
          language: currentAnalysis.detected_language,
          intensity,
        });
        if (requestIdRef.current !== myRequestId) return;
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          if (requestIdRef.current !== myRequestId) return;
          stopVoice();
        };
        audio.onerror = () => {
          if (requestIdRef.current !== myRequestId) return;
          stopVoice();
          setVoiceError('Voice playback unavailable right now.');
        };
        setVoiceLoading(false);
        setVoicePlaying(true);
        await audio.play();
      } catch {
        if (requestIdRef.current !== myRequestId) return;
        setVoiceLoading(false);
        setVoicePlaying(false);
        setVoiceError('Voice playback unavailable right now.');
      }
    },
    [intensity, stopVoice],
  );

  useEffect(() => {
    if (!analysis) {
      stopVoice();
      setVoiceError(null);
      return;
    }
    void playVoice(analysis);
    return () => {
      stopVoice();
    };
  }, [analysis, playVoice, stopVoice]);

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

  const handleClose = (): void => {
    stopVoice();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Pocket Roast AI"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl border border-sun-300/60 bg-white p-6 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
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

        {voiceError ? <p className="mt-2 text-xs text-red-600">{voiceError}</p> : null}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-navy-400">
          {voiceLoading || voicePlaying ? (
            <button
              type="button"
              onClick={stopVoice}
              className="btn-secondary btn-sm border-red-200 text-red-700 hover:bg-red-50"
            >
              {voiceLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              )}
              {voiceLoading ? 'Stop voice…' : 'Stop voice'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void playVoice(analysis)}
              className="btn-secondary btn-sm"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Listen to roast
            </button>
          )}
          <button type="button" onClick={handleClose} className="btn-primary btn-sm">
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
