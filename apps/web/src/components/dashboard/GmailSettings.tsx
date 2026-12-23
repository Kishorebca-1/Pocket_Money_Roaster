import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Mail, RefreshCw, Unlink } from 'lucide-react';
import { apiRequest, apiErrorMessage } from '../../lib/api';
import { useToast } from '../../contexts/ToastContext';
import { formatINR } from '../../lib/format';
import type { AllowancePeriod } from '@pocket-roast/shared';

type Status = { connected: boolean; email: string | null; lastSyncAt: string | null; detected: number };
type GmailTransaction = {
  id: string; message_id: string; reference_id: string | null; amount: number | string; transaction_date: string;
  merchant: string; transaction_type: 'income' | 'expense' | 'refund' | 'transfer' | 'unknown'; account_identifier: string | null;
};

function direction(type: GmailTransaction['transaction_type']): { label: string; className: string; incoming: boolean } {
  if (type === 'expense') return { label: 'Debited', className: 'bg-red-50 text-red-700', incoming: false };
  if (type === 'income') return { label: 'Credited', className: 'bg-emerald-50 text-emerald-700', incoming: true };
  if (type === 'refund') return { label: 'Refund credited', className: 'bg-emerald-50 text-emerald-700', incoming: true };
  if (type === 'transfer') return { label: 'Transfer', className: 'bg-royal-50 text-royal-700', incoming: false };
  return { label: 'Unknown', className: 'bg-navy-50 text-navy-600', incoming: false };
}

export function GmailSettings({ period }: { period: AllowancePeriod | null }): JSX.Element {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status | null>(null);
  const [transactions, setTransactions] = useState<GmailTransaction[]>([]);
  const [pending, setPending] = useState(false);
  const visibleTransactions = period
    ? transactions.filter((transaction) => transaction.transaction_date >= period.start && transaction.transaction_date <= period.end)
    : transactions;

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const [nextStatus, result] = await Promise.all([
        apiRequest<Status>('/api/gmail/status'),
        apiRequest<{ transactions: GmailTransaction[] }>('/api/gmail/transactions'),
      ]);
      setStatus(nextStatus);
      setTransactions(result.transactions);
    } catch (error) { toast.error(apiErrorMessage(error)); }
  }, [toast]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('gmail') === 'connected') {
      toast.success('Gmail connected.'); void refresh(); window.history.replaceState({}, '', window.location.pathname);
    }
  }, [refresh, toast]);

  async function connect(): Promise<void> {
    setPending(true);
    try { const result = await apiRequest<{ url: string }>('/api/gmail/connect', { method: 'POST' }); window.location.assign(result.url); }
    catch (error) { toast.error(apiErrorMessage(error)); setPending(false); }
  }
  async function sync(): Promise<void> {
    setPending(true);
    try { const result = await apiRequest<{ inserted: number }>('/api/gmail/sync', { method: 'POST' }); toast.success(`${result.inserted} new financial emails detected.`); await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ['finance'] })]); }
    catch (error) { toast.error(apiErrorMessage(error)); }
    finally { setPending(false); }
  }
  async function disconnect(): Promise<void> {
    setPending(true);
    try { await apiRequest('/api/gmail/connection', { method: 'DELETE' }); setStatus({ connected: false, email: null, lastSyncAt: null, detected: 0 }); setTransactions([]); toast.success('Gmail disconnected and imported email records deleted.'); }
    catch (error) { toast.error(apiErrorMessage(error)); }
    finally { setPending(false); }
  }

  return (
    <section className="card p-5" aria-labelledby="gmail-title">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-royal-50 text-royal-700"><Mail className="h-5 w-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="gmail-title" className="font-bold text-navy">Gmail transaction history</h2>
          <p className="mt-1 text-sm text-navy-500">Read-only access. Detected transactions show whether money was debited or credited.</p>
          {status?.connected ? <>
            <p className="mt-3 text-sm font-semibold text-emerald-700">Connected · {status.email}</p>
            <p className="text-xs text-navy-500">{status.lastSyncAt ? `Last sync ${new Date(status.lastSyncAt).toLocaleString()}` : 'Not synced yet'} · {status.detected} records detected</p>
          </> : <p className="mt-3 text-sm text-navy-500">{status ? 'Not connected' : 'Loading connection status…'}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {status?.connected ? <>
              <button className="btn-primary btn-sm" disabled={pending} onClick={() => void sync()}><RefreshCw className="h-4 w-4" aria-hidden="true" />Sync now</button>
              <button className="btn-secondary btn-sm" disabled={pending} onClick={() => void disconnect()}><Unlink className="h-4 w-4" aria-hidden="true" />Disconnect</button>
            </> : <button className="btn-primary btn-sm" disabled={pending} onClick={() => void connect()}><Mail className="h-4 w-4" aria-hidden="true" />Connect Gmail</button>}
          </div>
          {status?.connected ? <div className="mt-5 border-t border-navy-100 pt-4">
            <h3 className="text-sm font-bold text-navy">Detected transactions</h3>
            {visibleTransactions.length ? <ul className="mt-2 max-h-80 overflow-y-auto overscroll-contain divide-y divide-navy-100 pr-2" tabIndex={0} aria-label="Gmail transactions">
              {visibleTransactions.map((transaction) => {
                const kind = direction(transaction.transaction_type);
                return <li key={transaction.id} className="flex items-center gap-3 py-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${kind.className}`}>
                    {kind.incoming ? <ArrowDownLeft className="h-4 w-4" aria-hidden="true" /> : <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy">{transaction.merchant}</p>
                    <p className="text-xs text-navy-500">{transaction.transaction_date}{transaction.reference_id ? ` · Ref ${transaction.reference_id}` : ''} · <a className="font-semibold text-royal-700 underline" href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(transaction.message_id)}`} target="_blank" rel="noreferrer">Open receipt email</a></p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-navy">{kind.incoming ? '+' : transaction.transaction_type === 'expense' ? '−' : ''}{formatINR(Number(transaction.amount))}</p>
                    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${kind.className}`}>{kind.label}</span>
                  </div>
                </li>;
              })}
            </ul> : <p className="mt-2 text-sm text-navy-500">{transactions.length ? 'No Gmail transactions fall within the selected allowance period.' : 'No Gmail transactions detected yet. Choose Sync now to scan messages.'}</p>}
          </div> : null}
        </div>
      </div>
    </section>
  );
}
