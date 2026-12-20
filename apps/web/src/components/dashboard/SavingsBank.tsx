import { useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, PiggyBank } from 'lucide-react';
import { amountSchema } from '@pocket-roast/shared';
import { useDashboardSummary, useSavingsBalance } from '../../hooks/useFinance';
import { formatINR } from '../../lib/format';

export function SavingsBank(): JSX.Element {
  const savings = useSavingsBalance();
  const { summary } = useDashboardSummary();
  const [amount, setAmount] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  async function moveMoney(action: 'deposit' | 'withdraw'): Promise<void> {
    const parsed = amountSchema.safeParse(Number(amount));
    if (!parsed.success) { setError('Enter a valid amount greater than ₹0.'); return; }
    if (action === 'deposit' && summary?.remaining !== null && summary?.remaining !== undefined && parsed.data > summary.remaining) {
      setError(`You can save up to ${formatINR(Math.max(0, summary.remaining))} from your remaining balance.`);
      return;
    }
    setPending(true); setError(null); setNotice(null);
    try { await savings.change(parsed.data, action); setNotice(action === 'deposit' ? `Added ${formatINR(parsed.data)} to your savings.` : `Withdrew ${formatINR(parsed.data)} from your savings.`); setAmount(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update your savings.'); }
    finally { setPending(false); }
  }
  return <section className="card space-y-5 p-5 sm:p-6" aria-labelledby="savings-bank-title">
    <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-sun-50 text-sun-600"><PiggyBank className="h-6 w-6" aria-hidden="true" /></span><div><p className="section-eyebrow">Your third gulak</p><h2 id="savings-bank-title" className="font-display text-xl font-extrabold">Savings Bank</h2></div></div>
    <div className="rounded-2xl bg-navy-50 p-4"><p className="text-sm font-medium text-navy-500">Saved so far</p><p className="mt-1 font-display text-3xl font-extrabold text-navy">{savings.isLoading ? '…' : formatINR(savings.balance)}</p></div>
    <div className="space-y-3"><label htmlFor="savings-amount" className="text-sm font-semibold text-navy-700">Amount</label><div className="flex items-center gap-2"><span aria-hidden="true" className="font-semibold text-navy-500">₹</span><input id="savings-amount" className="input" type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="e.g. 100" /></div>
      <div className="grid grid-cols-2 gap-2"><button type="button" className="btn-primary justify-center" onClick={() => void moveMoney('deposit')} disabled={pending}><ArrowDownToLine className="h-4 w-4" aria-hidden="true" /> Add money</button><button type="button" className="btn-secondary justify-center" onClick={() => void moveMoney('withdraw')} disabled={pending || savings.balance <= 0}><ArrowUpFromLine className="h-4 w-4" aria-hidden="true" /> Withdraw</button></div>
    </div>
    {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <p className="text-xs text-navy-400">Deposits are reserved from your remaining balance. Withdrawals return money to it; savings are not counted as spending.</p>
  </section>;
}
