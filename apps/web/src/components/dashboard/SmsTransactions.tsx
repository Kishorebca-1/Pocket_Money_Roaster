import { useQuery } from '@tanstack/react-query';
import { formatINR } from '../../lib/format';
import { financeService } from '../../services/financeService';

export function SmsTransactions(): JSX.Element {
  const query = useQuery({
    queryKey: ['sms-transactions'],
    queryFn: financeService.getSmsTransactions,
    refetchInterval: 15000,
  });
  return (
    <section className="card p-5" aria-labelledby="sms-transactions-title">
      <h2 id="sms-transactions-title" className="font-bold text-navy">SMS transactions</h2>
      <p className="mt-1 text-sm text-navy-500">Recognized transactions from your connected phones.</p>
      {query.isLoading ? <p role="status" className="mt-3 text-sm">Loading transactions…</p> :
        query.isError ? <div role="alert" className="mt-3"><p>Could not load SMS transactions.</p><button className="btn-secondary btn-sm mt-2" onClick={() => void query.refetch()}>Retry</button></div> :
        !query.data?.length ? <p className="mt-3 text-sm text-navy-500">No recognized SMS transactions yet.</p> :
        <ul className="mt-3 max-h-80 overflow-y-auto overscroll-contain divide-y divide-navy-100 pr-2" tabIndex={0} aria-label="SMS transactions">{query.data.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-3">
            <div><p className="font-semibold text-navy">{item.merchant || item.sender}</p>
              <p className="text-xs text-navy-500">{item.transaction_type} · {new Date(item.transaction_date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p></div>
            {item.amount !== null && <span className="font-bold">{formatINR(Number(item.amount))}</span>}
          </li>
        ))}</ul>}
    </section>
  );
}
