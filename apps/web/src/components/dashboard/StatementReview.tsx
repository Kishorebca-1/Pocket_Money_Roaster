import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, FileUp, SkipForward } from 'lucide-react';
import type { StatementTransaction } from '@pocket-roast/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useFinanceActions } from '../../hooks/useFinance';
import { financeService } from '../../services/financeService';
import { getGuestSnapshot, guestCreateExpense, guestSetAllowance } from '../../store/guestStore';
import { formatINR } from '../../lib/format';

export function StatementReview(): JSX.Element {
  const { user } = useAuth();
  useFinanceActions();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<StatementTransaction[]>([]);
  const [index, setIndex] = useState(0);
  const [source, setSource] = useState('mock');
  const [moneySource, setMoneySource] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(0);
  const current = items[index];

  async function upload(file?: File): Promise<void> {
    if (!file) return;
    if (!user) { setError('Sign in to import a statement. Payment history stays private to your account.'); return; }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Choose a PDF, JPG, PNG, or WebP statement.'); return; }
    setBusy(true); setError(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => { const result = String(reader.result ?? ''); resolve(result.slice(result.indexOf(',') + 1)); }; reader.onerror = () => reject(new Error('Could not read the file.')); reader.readAsDataURL(file); });
      const response = await financeService.uploadStatement({ fileName: file.name, mimeType: file.type as 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp', base64Data });
      setItems(response.transactions); setSource(response.source); setIndex(0); setDone(0);
      if (!response.transactions.length) setError('No transactions were found. Try a clear statement export.');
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
      setDone((value) => value + (accept ? 1 : 0));
      if (index + 1 >= items.length) { setItems([]); setIndex(0); setError(`Review complete. ${done + (accept ? 1 : 0)} item(s) saved; skipped items were not changed.`); }
      else setIndex((value) => value + 1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save this item.'); }
    finally { setBusy(false); }
  }

  return <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="statement-review-title">
    <div><p className="section-eyebrow">Payment history</p><h2 id="statement-review-title" className="font-display text-xl font-extrabold">Review statement</h2><p className="mt-1 text-sm text-navy-500">Upload a statement, then confirm one transaction at a time.</p></div>
    {!current ? <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={busy}><FileUp className="h-4 w-4" aria-hidden="true" />{busy ? 'Reading statement…' : 'Choose statement'}</button> : <div className="space-y-3 rounded-2xl border border-royal-100 bg-royal-50/60 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-royal-700">Payment {index + 1} of {items.length}</p><p className="text-2xl font-extrabold text-navy">{formatINR(current.amount)} <span className="text-sm font-semibold">{current.direction === 'debit' ? 'paid' : 'received'}</span></p><p className="text-sm text-navy-600">{current.direction === 'debit' ? `Was this for “${current.description}” · ${current.category} · ${current.date}?` : `Where did you get this money? Confirming adds it to your allowance (${current.date}).`}</p>{current.direction === 'credit' && <label className="block text-sm">Money source<input className="input mt-1" value={moneySource} maxLength={120} onChange={(event) => setMoneySource(event.target.value)} placeholder="Pocket money, refund, gift…" /></label>}<div className="grid grid-cols-2 gap-2"><button type="button" className="btn-primary justify-center" disabled={busy || (current.direction === 'credit' && !moneySource.trim())} onClick={() => void review(true)}><Check className="h-4 w-4" aria-hidden="true"/> Confirm</button><button type="button" className="btn-secondary justify-center" disabled={busy} onClick={() => void review(false)}><SkipForward className="h-4 w-4" aria-hidden="true"/> Skip</button></div></div>}
    <input ref={fileRef} className="sr-only" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => void upload(event.currentTarget.files?.[0])} />
    {error && <p role="status" className="text-sm text-navy-600">{error}</p>}{source === 'mock' && <p className="text-xs text-amber-700">Demo extraction · not Gemini</p>}
  </section>;
}
