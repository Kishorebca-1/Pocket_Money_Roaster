import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, HeartHandshake, Loader2, ShieldAlert, Square, Volume2 } from 'lucide-react';
import type {
  DashboardSummary,
  FamilyPersona,
  PurchaseAdviceResponse,
} from '@pocket-roast/shared';
import { Modal } from '../ui/Modal';
import { financeService } from '../../services/financeService';
import { apiErrorMessage } from '../../lib/api';
import { formatINR } from '../../lib/format';

interface PurchaseAdvisorModalProps {
  open: boolean;
  onClose: () => void;
  summary: DashboardSummary | null | undefined;
}

const PERSONA_OPTIONS: Array<{ value: FamilyPersona; label: string; subtitle: string }> = [
  { value: 'mom', label: 'Mom', subtitle: 'Practical & caring' },
  { value: 'dad', label: 'Dad', subtitle: 'Strict budget math' },
  { value: 'sibling', label: 'Elder Sibling', subtitle: 'Honest reality check' },
];

function computeDaysRemaining(summary: DashboardSummary | null | undefined): number {
  if (!summary?.period?.end) return 15;
  const end = new Date(`${summary.period.end}T23:59:59+05:30`);
  const diffMs = end.getTime() - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(1, Math.min(366, days));
}

export function PurchaseAdvisorModal({ open, onClose, summary }: PurchaseAdvisorModalProps): JSX.Element {
  const [itemName, setItemName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [persona, setPersona] = useState<FamilyPersona>('mom');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PurchaseAdviceResponse | null>(null);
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

  const playPersonaVoice = useCallback(
    async (adviceResult: PurchaseAdviceResponse): Promise<void> => {
      stopVoice();
      const myRequestId = requestIdRef.current;
      setVoiceLoading(true);
      setVoiceError(null);
      try {
        const text = `${adviceResult.headline}. ${adviceResult.advice}`;
        const blob = await financeService.getRoastVoice(text, { persona: adviceResult.persona });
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
    [stopVoice],
  );

  useEffect(() => {
    if (!open) {
      stopVoice();
      return;
    }
    if (result) {
      void playPersonaVoice(result);
    }
    return () => {
      stopVoice();
    };
  }, [open, result, playPersonaVoice, stopVoice]);

  const daysRemaining = computeDaysRemaining(summary);

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const price = Number(priceText);
    if (!itemName.trim()) {
      setError('Tell me what you want to buy.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError('Enter a valid price greater than 0.');
      return;
    }

    setPending(true);
    setError(null);
    try {
      const response = await financeService.getPurchaseAdvice({
        itemName: itemName.trim(),
        price,
        persona,
        allowanceAmount: summary?.allowance?.amount ?? null,
        spentAmount: summary?.totalSpent ?? 0,
        remainingAmount: summary?.remaining ?? null,
        daysRemaining,
      });
      setResult(response);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const verdictBadge = result ? (
    result.verdict === 'buy' ? (
      <span className="chip-success">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Safe to buy
      </span>
    ) : result.verdict === 'wait' ? (
      <span className="chip-sun">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        Think &amp; wait
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
        Skip for now
      </span>
    )
  ) : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Should I buy this?"
      description="Ask Mom, Dad, or an Elder Sibling based on your remaining allowance and days left."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="advisor-item" className="mb-1 block text-xs font-semibold text-navy-700">
            What do you want to buy?
          </label>
          <input
            id="advisor-item"
            type="text"
            className="input"
            placeholder="e.g. Nike sneakers, hoodie, concert ticket"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            disabled={pending}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="advisor-price" className="mb-1 block text-xs font-semibold text-navy-700">
              Price (₹)
            </label>
            <input
              id="advisor-price"
              type="number"
              min="1"
              step="any"
              className="input"
              placeholder="e.g. 1200"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              disabled={pending}
            />
          </div>

          <div>
            <label htmlFor="advisor-persona" className="mb-1 block text-xs font-semibold text-navy-700">
              Ask who?
            </label>
            <select
              id="advisor-persona"
              className="select"
              value={persona}
              onChange={(e) => setPersona(e.target.value as FamilyPersona)}
              disabled={pending}
            >
              {PERSONA_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.subtitle})
                </option>
              ))}
            </select>
          </div>
        </div>

        {summary?.remaining !== null && summary?.remaining !== undefined ? (
          <p className="rounded-xl bg-navy-50 px-3 py-2 text-xs text-navy-600">
            Current budget: <span className="font-bold text-navy">{formatINR(summary.remaining)}</span> remaining for{' '}
            <span className="font-bold text-navy">{daysRemaining}</span> day{daysRemaining === 1 ? '' : 's'}.
          </p>
        ) : (
          <p className="rounded-xl bg-sun-50 px-3 py-2 text-xs text-sun-700">
            Tip: Set your monthly/weekly allowance in the Dashboard for exact budget math.
          </p>
        )}

        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert">
            {error}
          </p>
        ) : null}

        {result ? (
          <div className="rounded-2xl border border-navy-100 bg-paper p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-royal-700">
                <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                {PERSONA_OPTIONS.find((p) => p.value === result.persona)?.label} says
              </span>
              {verdictBadge}
            </div>
            <p className="font-display text-base font-bold text-navy">{result.headline}</p>
            <p className="text-sm leading-relaxed text-navy-700">{result.advice}</p>
            {result.remainingAfter !== null && result.dailyBudgetAfter !== null ? (
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-navy-500">
                <span className="chip bg-white">After buying: {formatINR(Math.max(0, result.remainingAfter))}</span>
                <span className="chip bg-white">Daily budget: {formatINR(Math.max(0, result.dailyBudgetAfter))}/day</span>
              </div>
            ) : null}
            {voiceError ? <p className="text-xs text-red-600">{voiceError}</p> : null}
            <div className="pt-1">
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
                  onClick={() => void playPersonaVoice(result)}
                  className="btn-secondary btn-sm"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Listen to {PERSONA_OPTIONS.find((p) => p.value === result.persona)?.label}
                </button>
              )}
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary btn-sm" onClick={onClose} disabled={pending}>
            Close
          </button>
          <button type="submit" className="btn-primary btn-sm" disabled={pending}>
            {pending ? 'Checking…' : 'Ask family'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
