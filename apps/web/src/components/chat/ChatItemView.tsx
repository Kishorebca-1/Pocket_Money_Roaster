import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Flame,
  FlaskConical,
  HelpCircle,
  Lightbulb,
  MapPin,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { CategoryBadge } from '../ui/CategoryBadge';
import { formatExpenseDate, formatINR, formatTime } from '../../lib/format';
import type { ChatErrorItem, ChatItem } from './types';
import { StatementReport } from '../../pages/ChatPage';

interface ChatItemViewProps {
  item: ChatItem;
  onRetry: (item: ChatErrorItem) => void;
  retrying?: boolean;
  hideClarification?: boolean;
  onStatementRoast?: (item: Extract<ChatItem, { role: 'statement' }>) => void;
}

export function ChatItemView({ item, onRetry, retrying = false, hideClarification = false, onStatementRoast }: ChatItemViewProps): JSX.Element {
  if (item.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%]">
          <div className="rounded-2xl rounded-br-md bg-royal-600 px-4 py-3 text-sm font-medium leading-relaxed text-white shadow-soft">
            {item.text}
          </div>
          <p className="mt-1.5 px-1 text-right text-[11px] text-navy-400">{formatTime(item.createdAt)}</p>
        </div>
      </div>
    );
  }

  if (item.role === 'error') {
    const retryLabel = item.retry.kind === 'roast' ? 'Retry roast' : 'Retry request';
    return (
      <div className="flex items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-red-100 text-red-600">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="max-w-[92%] flex-1 sm:max-w-[85%]">
          <div className="rounded-2xl rounded-tl-md border border-red-200 bg-red-50 p-4" role="alert">
            <p className="text-sm font-semibold text-red-900">That did not go through.</p>
            <p className="mt-1 text-sm leading-relaxed text-red-800">{item.message}</p>
            <button type="button" onClick={() => onRetry(item)} disabled={retrying} className="btn-secondary btn-sm mt-3 border-red-200 bg-white text-red-800 hover:bg-red-50">
              <RotateCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
              {retrying ? 'Retrying…' : retryLabel}
            </button>
          </div>
          <p className="mt-1.5 px-1 text-[11px] text-navy-400">{formatTime(item.createdAt)}</p>
        </div>
      </div>
    );
  }

  if (item.role === 'statement') {
    const extras = item.transactions.filter((transaction) => transaction.direction === 'debit' && !transaction.necessary);
    const extraTotal = extras.reduce((sum, transaction) => sum + transaction.amount, 0);
    const biggest = [...extras].sort((a, b) => b.amount - a.amount)[0];
    const roast = extras.length
      ? `Your wallet watched ${formatINR(extraTotal)} disappear into extras${biggest ? `, led by ${biggest.description} at ${formatINR(biggest.amount)}` : ''}. That statement has more plot twists than your budget.`
      : 'A rare plot twist: no clearly discretionary debits showed up. Your wallet gets a brief moment of peace.';
    return <div className="flex items-start gap-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-royal-600 text-white shadow-soft"><Flame className="h-4 w-4" aria-hidden="true" /></span><div className="min-w-0 flex-1"><div className="rounded-2xl rounded-tl-md border border-navy-100 bg-white p-4 shadow-sm sm:p-5"><span className="chip-royal">{item.source === 'mock' ? 'Demo AI (mock) · not Gemini' : 'Gemini AI'}</span><StatementReport transactions={item.transactions} /><button type="button" className="mt-4 block w-full rounded-2xl border border-orange-200 bg-orange-50 p-3.5 text-left transition hover:bg-orange-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-royal-500" onClick={() => onStatementRoast?.(item)}><span className="block text-[11px] font-bold uppercase tracking-wider text-orange-700">The roast · open popup</span><span className="mt-1 block text-sm font-medium leading-relaxed text-navy-800">{roast}</span></button><div className="mt-3 rounded-xl border border-sun-200 bg-sun-50 p-3 text-sm"><strong>Advice:</strong> Review the extra spending above and set a small weekly cap for the categories with the highest totals.</div></div><p className="mt-1.5 px-1 text-[11px] text-navy-400">{formatTime(item.createdAt)}</p></div></div>;
  }

  const { analysis, source, saved, savedLocally } = item;
  const isExpense = analysis.intent === 'expense';

  return (
    <div className="flex items-start gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-royal-600 text-white shadow-soft">
        <Flame className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 max-w-[92%] flex-1 sm:max-w-[88%]">
        <div className="rounded-2xl rounded-tl-md border border-navy-100 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center gap-1.5">
            {isExpense && saved ? (
              <span className="chip-success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                {savedLocally ? 'Saved on this device' : 'Saved automatically'}
              </span>
            ) : null}
            {isExpense && !saved ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                Not saved
              </span>
            ) : null}
            {analysis.intent === 'clarification_required' ? (
              <span className="chip-sun">
                <HelpCircle className="h-3 w-3" aria-hidden="true" />
                Needs one detail
              </span>
            ) : null}
            {analysis.intent === 'not_expense' ? <span className="chip">Not an expense</span> : null}
            {source === 'mock' ? (
              <span className="chip-sun" title="MOCK_AI is enabled on the server. These responses are simulated by the offline demo engine, not Gemini.">
                <FlaskConical className="h-3 w-3" aria-hidden="true" />
                Demo AI (mock) · not Gemini
              </span>
            ) : (
              <span className="chip-royal">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Gemini AI
              </span>
            )}
          </div>

          {isExpense ? (
            <>
              <div className="mt-3.5 flex items-start gap-2.5">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-orange-50 text-orange-600">
                  <Flame className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400">The roast</p>
                  <p className="mt-1 text-[15px] font-medium leading-relaxed text-navy-800">{analysis.roast}</p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-navy-100 bg-navy-50/70 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-white px-2.5 py-1 font-display text-lg font-extrabold text-navy shadow-sm">
                    {analysis.amount !== null ? formatINR(analysis.amount) : '—'}
                  </span>
                  <span className="text-sm font-semibold text-navy">{analysis.description ?? 'Expense'}</span>
                  {analysis.category ? <CategoryBadge category={analysis.category} /> : null}
                  {analysis.expense_date ? (
                    <span className="chip bg-white">
                      <CalendarDays className="h-3 w-3" aria-hidden="true" />
                      {formatExpenseDate(analysis.expense_date)}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-navy-400">
                  <span>{Math.round(analysis.confidence * 100)}% extraction confidence</span>
                  {saved ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {savedLocally ? 'Guest record — stays in this browser only' : 'Added to your expense history'}
                    </span>
                  ) : (
                    <span>Expense was not recorded. Try saving again or use the manual form.</span>
                  )}
                </p>
              </div>

              {analysis.saving_tip ? (
                <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-sun-200 bg-sun-50 p-3.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sun-200/70 text-sun-600">
                    <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sun-600">One saving tip</p>
                    <p className="mt-1 text-sm leading-relaxed text-navy-700">{analysis.saving_tip}</p>
                  </div>
                </div>
              ) : null}

              {saved ? (
                <div className="mt-3 px-1">
                  <Link to="/dashboard" className="link text-xs">
                    View in dashboard →
                  </Link>
                </div>
              ) : null}
            </>
          ) : (
            <div className="mt-3">
              {!hideClarification ? (
                <div className={`animate-fade-in flex items-start gap-2.5 rounded-2xl border p-3.5 ${analysis.intent === 'clarification_required' ? 'border-sun-200 bg-sun-50' : 'border-navy-100 bg-navy-50/70'}`}>
                  <HelpCircle className={`mt-0.5 h-4 w-4 shrink-0 ${analysis.intent === 'clarification_required' ? 'text-sun-600' : 'text-royal-600'}`} aria-hidden="true" />
                  <p className="text-sm font-medium leading-relaxed text-navy-800">
                    {analysis.clarification ?? 'Tell me what you spent money on and how much it cost.'}
                  </p>
                </div>
              ) : null}
              {analysis.roast ? <p className="mt-2.5 px-1 text-xs italic leading-relaxed text-navy-500">“{analysis.roast}”</p> : null}
            </div>
          )}
        </div>
        <p className="mt-1.5 px-1 text-[11px] text-navy-400">{formatTime(item.createdAt)}</p>
      </div>
    </div>
  );
}
