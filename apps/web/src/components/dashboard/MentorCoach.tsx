import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { DashboardSummary, Expense } from '@pocket-roast/shared';
import { useReducedMotion } from 'motion/react';
import { PiggyFallback } from '../landing/PiggyFallback';
import { financeService } from '../../services/financeService';
import type { FinancialCoachResponse } from '@pocket-roast/shared';

interface MentorCoachProps { summary: DashboardSummary | null; expenses: Expense[]; }
export function MentorCoach({ summary, expenses }: MentorCoachProps): JSX.Element {
  const reducedMotion = useReducedMotion();
  const [turn, setTurn] = useState<FinancialCoachResponse | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const snapshot = useMemo(() => {
    const topCategories = new Map<string, number>();
    for (const item of expenses) topCategories.set(item.category, (topCategories.get(item.category) ?? 0) + item.amount);
    return [...topCategories.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([category, total]) => ({ category, total }));
  }, [expenses]);

  useEffect(() => {
    if (!summary || turn) return;
    let cancelled = false;
    setPending(true);
    financeService.getFinancialCoachTurn({ step: 'start' }).then((response) => { if (!cancelled) setTurn(response); }).catch(() => { if (!cancelled) setError('Could not load your mentor. Try again.'); }).finally(() => { if (!cancelled) setPending(false); });
    return () => { cancelled = true; };
  }, [summary, turn]);

  async function nextSuggestion(answer?: string): Promise<void> {
    setPending(true); setError(null);
    try {
      const response = await financeService.getFinancialCoachTurn({ step: 'plan', answer: answer ?? 'Give me my next suggestion based on my latest spending' });
      setTurn(response);
    } catch { setError('Could not get the next suggestion. Try again.'); }
    finally { setPending(false); }
  }

  return <section className="card overflow-hidden" aria-labelledby="mentor-coach-title">
    <div className="relative h-44 overflow-hidden bg-gradient-to-br from-royal-50 to-navy-100 sm:h-52"><div className="absolute inset-0" aria-hidden="true"><PiggyFallback /></div><div className={`absolute inset-0 ${reducedMotion ? '' : 'animate-pulse'} bg-royal-200/10`} /></div>
    <div className="space-y-4 p-5 sm:p-6"><div><p className="section-eyebrow flex items-center gap-1"><Sparkles className="h-3 w-3" aria-hidden="true"/>Financial mentor</p><h2 id="mentor-coach-title" className="font-display text-xl font-extrabold">Your money check-in</h2></div>
      <p className="rounded-2xl border border-royal-100 bg-royal-50/60 p-4 text-sm leading-relaxed text-navy-700" aria-live="polite">{pending && !turn ? 'Looking at your budget and spending…' : turn?.message || 'Your personal check-in is ready.'}</p>
      <p className="text-xs text-navy-500">{summary?.configured ? `${summary.expenseCountInPeriod} expenses reviewed · budget ${summary.active && summary.remaining !== null ? `has ₹${Math.round(summary.remaining)} remaining` : 'not currently active'}. ${snapshot[0] ? `${snapshot[0].category} is your highest tracked category.` : ''}` : 'Add an allowance to get suggestions tailored to your budget.'}</p>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn-primary btn-sm" onClick={() => void nextSuggestion()} disabled={pending}><ArrowRight className="h-4 w-4" aria-hidden="true"/>{pending ? 'Thinking…' : 'Next suggestion'}</button>{turn?.source === 'mock' && <span className="self-center text-[11px] text-navy-400">Demo mentor · not Grok</span>}</div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </div>
  </section>;
}
