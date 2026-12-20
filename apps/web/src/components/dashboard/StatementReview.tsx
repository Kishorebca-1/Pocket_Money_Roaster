import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, FileUp, SkipForward } from 'lucide-react';
import type { StatementInsightsResponse } from '@pocket-roast/shared';
import type { StatementTransaction } from '@pocket-roast/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useFinanceActions } from '../../hooks/useFinance';
import { financeService } from '../../services/financeService';
import { getGuestSnapshot, guestCreateExpense, guestSetAllowance } from '../../store/guestStore';
import { formatINR } from '../../lib/format';

export function StatementReview({ onTotalsChange }: { onTotalsChange?: (totals: { spent: number; income: number }) => void }): JSX.Element {
  const { user } = useAuth();
  useFinanceActions();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Array<StatementTransaction & { reviewState: 'pending' | 'saved' | 'skipped' }>>([]);
  const [index, setIndex] = useState(0);
  const [source, setSource] = useState('mock');
  const [moneySource, setMoneySource] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [insights, setInsights] = useState<StatementInsightsResponse | null>(null);
  const current = items[index];

  async function upload(file?: File): Promise<void> {
    if (!file) return;
    if (!user) { setError('Sign in to import a statement. Payment history stays private to your account.'); return; }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Choose a PDF, JPG, PNG, or WebP statement.'); return; }
    setBusy(true); setError(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => { const result = String(reader.result ?? ''); resolve(result.slice(result.indexOf(',') + 1)); }; reader.onerror = () => reject(new Error('Could not read the file.')); reader.readAsDataURL(file); });
      const response = await financeService.uploadStatement({ fileName: file.name, mimeType: file.type as 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp', base64Data });
      setItems(response.transactions.map((item) => ({ ...item, reviewState: item.purposeKnown ? 'saved' : 'pending' }))); setSource(response.source); setIndex(0); setInsights(null);
      const debits = response.transactions.filter((item) => item.direction === 'debit');
      const definite = response.transactions.filter((item) => item.purposeKnown);
      for (const item of definite) {
        if (item.direction === 'debit') await financeService.confirmStatementItem({ direction: 'debit', amount: item.amount, description: item.description, category: item.category, date: item.date });
        else await financeService.confirmStatementItem({ direction: 'credit', amount: item.amount, source: item.description || 'Statement income', date: item.date });
      }
      onTotalsChange?.({ spent: definite.filter((item) => item.direction === 'debit').reduce((sum, item) => sum + item.amount, 0), income: definite.filter((item) => item.direction === 'credit').reduce((sum, item) => sum + item.amount, 0) });
      if (definite.length) await queryClient.invalidateQueries({ queryKey: ['finance'] });
      if (debits.length) { try { setInsights(await financeService.getStatementInsights({ transactions: debits })); } catch { setInsights({ byTypeAdvice: 'Review optional purchases in your largest type first, then set a smaller limit for next month.', byMonthAdvice: 'Compare each month and try skipping one non-essential purchase in a month where spending rose.', source: 'mock' }); } }
      if (!response.transactions.length) setError('No transactions were found. Try a clear statement export.');
      else if (!response.transactions.some((item) => !item.purposeKnown)) setError(`Saved ${definite.length} clear transaction(s). The statement analysis will stay visible until refresh or another upload.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not read this statement.'); }
    finally { setBusy(false); }
  }

  async function review(accept: boolean): Promise<void> {
    if (!current) return;
    setBusy(true); setError(null);
    try {
      if (accept && user) {
        if (current.direction === 'debit') await financeService.confirmStatementItem({ direction: 'debit', amount: current.amount, description: current.description, category: current.category, date: current.date });
        else await financeService.confirmStatementItem({ direction: 'credit', amount: current.amount, source: moneySource, date: current.date });
        await queryClient.invalidateQueries({ queryKey: ['finance'] });
      } else if (accept) {
        if (current.direction === 'debit') guestCreateExpense({ amount: current.amount, description: current.description, category: current.category, date: current.date }, { source: 'import' });
        else { const allowance = getGuestSnapshot().allowance; guestSetAllowance({ amount: (allowance?.amount ?? 0) + current.amount, periodType: allowance?.periodType ?? 'monthly', startDate: allowance?.startDate ?? null, endDate: allowance?.endDate ?? null }); }
      }
      setItems((existing) => existing.map((item, itemIndex) => itemIndex === index ? { ...item, reviewState: accept ? 'saved' : 'skipped' } : item));
      if (accept) onTotalsChange?.({ spent: current.direction === 'debit' ? current.amount : 0, income: current.direction === 'credit' ? current.amount : 0 });
      const next = items.findIndex((item, itemIndex) => itemIndex > index && item.reviewState === 'pending');
      if (next >= 0) setIndex(next);
      else setIndex(items.findIndex((item) => item.reviewState === 'pending' && items.indexOf(item) !== index));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save this item.'); }
    finally { setBusy(false); }
  }

  return <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="statement-review-title">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-eyebrow">Payment history</p><h2 id="statement-review-title" className="font-display text-xl font-extrabold">Review statement</h2><p className="mt-1 text-sm text-navy-500">Upload a statement to see spending by type and month.</p></div><button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={busy}><FileUp className="h-4 w-4" aria-hidden="true" />{busy ? 'Reading statement…' : items.length ? 'Upload another statement' : 'Upload statement'}</button></div>
    {current?.reviewState === 'pending' && <div className="space-y-3 rounded-2xl border border-royal-100 bg-royal-50/60 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-royal-700">Needs review · payment {index + 1} of {items.length}</p><p className="text-2xl font-extrabold text-navy">{formatINR(current.amount)} <span className="text-sm font-semibold">{current.direction === 'debit' ? 'paid' : 'received'}</span></p><p className="text-sm text-navy-600">{current.direction === 'debit' ? `Where was this spent? “${current.description}” · ${current.date}` : `Where did this money come from? · ${current.date}`}</p>{current.direction === 'credit' && <label className="block text-sm">Money source<input className="input mt-1" value={moneySource} maxLength={120} onChange={(event) => setMoneySource(event.target.value)} placeholder="Pocket money, refund, gift…" /></label>}<div className="grid grid-cols-2 gap-2"><button type="button" className="btn-primary justify-center" disabled={busy || (current.direction === 'credit' && !moneySource.trim())} onClick={() => void review(true)}><Check className="h-4 w-4" aria-hidden="true"/> Confirm</button><button type="button" className="btn-secondary justify-center" disabled={busy} onClick={() => void review(false)}><SkipForward className="h-4 w-4" aria-hidden="true"/> Skip</button></div></div>}
    {items.length > 0 && <StatementCharts transactions={items} insights={insights ?? { byTypeAdvice: 'Review optional purchases in your largest type first, then set a smaller limit for next month.', byMonthAdvice: 'Compare each month and try skipping one non-essential purchase in a month where spending rose.', source: 'mock' }} />}
    {items.some((item) => item.reviewState === 'pending') === false && items.length > 0 && <p className="text-sm text-navy-500">All clear transactions were saved; skipped unclear transactions were left out. Charts remain available until refresh or another statement upload.</p>}
    <input ref={fileRef} className="sr-only" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => void upload(event.currentTarget.files?.[0])} />
    {error && <p role="status" className="text-sm text-navy-600">{error}</p>}{source === 'mock' && <p className="text-xs text-amber-700">Demo extraction · not Gemini</p>}
  </section>;
}

function StatementCharts({ transactions, insights }: { transactions: StatementTransaction[]; insights: StatementInsightsResponse }): JSX.Element {
  const debits = transactions.filter((item) => item.direction === 'debit');
  const typeGroups = groupTransactions(debits, (item) => item.merchantType === 'other' ? item.category : item.merchantType.replace('_', ' '));
  const monthGroups = groupTransactions(debits, (item) => item.date.slice(0, 7));
  const nestedChart = (groups: Map<string, Map<string, number>>) => <div className="space-y-3">{[...groups.entries()].sort((a,b) => [...b[1].values()].reduce((x,y)=>x+y,0)-[...a[1].values()].reduce((x,y)=>x+y,0)).map(([heading, children]) => { const total = [...children.values()].reduce((sum, amount) => sum + amount, 0); const max = Math.max(1, ...[...children.values()]); return <div key={heading} className="rounded-xl border border-navy-100 p-3"><div className="mb-2 flex justify-between text-sm font-bold capitalize"><span>{heading}</span><span>{formatINR(total)}</span></div><div className="space-y-2">{[...children.entries()].sort((a,b) => b[1]-a[1]).map(([label, amount]) => <div key={label} className="grid grid-cols-[minmax(4rem,7rem)_1fr_auto] items-center gap-2 text-xs"><span className="truncate" title={label}>{label}</span><div className="h-2.5 overflow-hidden rounded-full bg-navy-100"><div className="h-full rounded-full bg-royal-500" style={{ width: `${Math.max(3, amount / max * 100)}%` }} /></div><span>{formatINR(amount)}</span></div>)}</div></div>; })}</div>;
  return <div className="space-y-4 border-t border-navy-100 pt-4"><div className="grid gap-4 sm:grid-cols-2"><section><h3 className="mb-3 text-sm font-bold text-navy-800">By type</h3>{nestedChart(typeGroups)}<p className="mt-3 rounded-xl bg-sun-50 p-3 text-sm text-navy-700">{insights.byTypeAdvice}</p></section><section><h3 className="mb-3 text-sm font-bold text-navy-800">By month</h3>{nestedChart(monthGroups)}<p className="mt-3 rounded-xl bg-sun-50 p-3 text-sm text-navy-700">{insights.byMonthAdvice}</p></section></div>{insights.source === 'mock' && <p className="text-xs text-navy-400">Demo insight · not Grok</p>}</div>;
}

function groupTransactions(transactions: StatementTransaction[], keyFor: (item: StatementTransaction) => string): Map<string, Map<string, number>> {
  const groups = new Map<string, Map<string, number>>();
  for (const item of transactions) { const key = keyFor(item); const children = groups.get(key) ?? new Map<string, number>(); children.set(item.description, (children.get(item.description) ?? 0) + item.amount); groups.set(key, children); }
  return groups;
}
