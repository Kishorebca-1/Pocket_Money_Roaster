import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Eraser, Flame, FlaskConical, HeartHandshake, Paperclip, Plus, SendHorizontal } from 'lucide-react';
import {
  AI_LANGUAGE_OPTIONS,
  LIMITS,
  type AiExpenseAnalysis,
  type AiExpenseRequest,
  type AiLanguage,
  type AiRoastRequest,
  type AiRoastResponse,
  type Expense,
  type ExpenseInput,
} from '@pocket-roast/shared';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useDashboardSummary, useFinanceActions } from '../hooks/useFinance';
import { apiErrorMessage, isAbortError } from '../lib/api';
import { formatExpenseDate, formatINR } from '../lib/format';
import { guestCreateExpense, getGuestSnapshot, guestSetAllowance } from '../store/guestStore';
import { financeService } from '../services/financeService';
import { newIdempotencyKey } from '../lib/idempotency';
import { ChatItemView } from '../components/chat/ChatItemView';
import { RoastPopup } from '../components/chat/RoastPopup';
import { TypingIndicator } from '../components/chat/TypingIndicator';
import type { ChatErrorItem, ChatItem } from '../types';
import { ExpenseFormModal } from '../components/dashboard/ExpenseFormModal';
import { PurchaseAdvisorModal } from '../components/chat/PurchaseAdvisorModal';
import { PiggyMark } from '../components/ui/Logo';
import type { StatementTransaction } from '@pocket-roast/shared';

export function StatementReport({ transactions }: { transactions: StatementTransaction[] }): JSX.Element {
  const groups = ['ecommerce', 'grocery', 'food', 'transport', 'entertainment', 'education', 'personal_care', 'other'] as const;
  const labels: Record<(typeof groups)[number], string> = { ecommerce: 'E-commerce', grocery: 'Grocery', food: 'Food', transport: 'Transport', entertainment: 'Entertainment', education: 'Education', personal_care: 'Personal care', other: 'Other' };
  const groceriesViaEcommerce = transactions.filter((item) => item.merchantType === 'ecommerce' && /grocery|groceries|supermarket|vegetable|produce|mart/i.test(item.description));
  const row = (item: StatementTransaction, marked = false) => <tr key={`${marked ? 'cross' : 'main'}-${item.date}-${item.amount}-${item.description}`} className={marked ? 'bg-sun-100' : undefined}><td className="px-3 py-2">{item.date}</td><td className="px-3 py-2">{item.description}{marked && <span className="ml-2 rounded-full bg-sun-200 px-2 py-0.5 text-xs font-semibold">Cross-listed</span>}</td><td className="px-3 py-2 text-right">{formatINR(item.amount)}</td></tr>;
  return <section className="mt-3 w-full space-y-4 rounded-2xl border border-royal-100 bg-white p-4 text-sm" aria-label="Statement spending report"><h3 className="font-bold text-navy">Statement breakdown</h3><div className="grid gap-3 sm:grid-cols-2"><div><h4 className="font-semibold text-navy">Necessary spending</h4><p className="text-xs text-navy-500">{formatINR(transactions.filter((item) => item.direction === 'debit' && item.necessary).reduce((sum, item) => sum + item.amount, 0))}</p></div><div><h4 className="font-semibold text-navy">Extra / discretionary spending</h4><p className="text-xs text-navy-500">{formatINR(transactions.filter((item) => item.direction === 'debit' && !item.necessary).reduce((sum, item) => sum + item.amount, 0))}</p></div></div><div className="overflow-x-auto"><table className="w-full min-w-[440px] border-collapse text-left"><thead><tr className="border-b border-navy-100 text-xs text-navy-500"><th className="px-3 py-2">Date</th><th className="px-3 py-2">High spend / extras</th><th className="px-3 py-2 text-right">Amount</th></tr></thead><tbody>{transactions.filter((item) => item.direction === 'debit' && !item.necessary).map((item) => row(item))}</tbody></table></div>{groups.map((group) => { const rows = transactions.filter((item) => item.direction === 'debit' && (item.merchantType === group || (group === 'grocery' && item.merchantType === 'ecommerce' && /grocery|groceries|supermarket|vegetable|produce|mart/i.test(item.description)))); return <div key={group}><h4 className="mb-1 font-semibold text-navy">{labels[group]}</h4><div className="overflow-x-auto"><table className="w-full min-w-[440px] border-collapse text-left"><thead><tr className="border-b border-navy-100 text-xs text-navy-500"><th className="px-3 py-2">Date</th><th className="px-3 py-2">Transaction</th><th className="px-3 py-2 text-right">Amount</th></tr></thead><tbody>{rows.map((item) => row(item, group === 'grocery' && item.merchantType === 'ecommerce'))}</tbody></table></div></div>; })}{groceriesViaEcommerce.length > 0 && <p className="rounded-xl bg-sun-50 p-3 text-xs text-navy-600">Marked transactions were bought through e-commerce and also classified as grocery: {groceriesViaEcommerce.map((item) => `${item.description} (${formatINR(item.amount)})`).join(', ')}.</p>}</section>;
}

const SUGGESTIONS: Record<AiLanguage, string[]> = {
  auto: [
    'I spent ₹100 on momos today.',
    'Maine 250 rupaye ka hoodie kharida',
    'Ami aaj 120 taka diye biryani kheyechi',
    'আজ ৫০ টাকায় রিকশায় গেলাম',
  ],
  hinglish: [
    'Aaj 100 rupaye ki momos khai',
    'Maine 250 rupaye ka hoodie kharida',
    'Kal auto mein 60 rupaye kharch kiye',
    'Aaj 40 rupaye ki chai aur samosa liya',
  ],
  banglish: [
    'Ami aaj 100 taka diye momos kheyechi',
    'Aaj 120 taka diye biryani kinlam',
    'Kal 40 taka auto bhara diyechi',
    'Ami 250 taka diye ekta t-shirt kinlam',
  ],
  bengali: [
    'আজ ১০০ টাকায় মোমো খেলাম',
    'কাল ৫০ টাকায় রিকশায় গেলাম',
    'আজ ১২০ টাকায় বিরিয়ানি কিনলাম',
    'আমি ২৫০ টাকায় একটা টি-শার্ট কিনেছি',
  ],
};

function newMessageId(): string {
  return newIdempotencyKey('m');
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function analysisFromRoast(expense: Expense, response: AiRoastResponse): AiExpenseAnalysis {
  return {
    intent: 'expense',
    amount: expense.amount,
    description: expense.description,
    category: expense.category,
    expense_date: expense.date,
    detected_language: response.detected_language,
    detected_script: response.detected_language === 'bengali' ? 'bengali' : 'latin',
    roast: response.roast,
    saving_tip: response.saving_tip,
    confidence: 1,
    clarification: null,
  };
}

const CHAT_STORAGE_LIMIT = 30;

function chatStorageKey(userId: string | undefined): string {
  return `pocket-roast:chat:${userId ?? 'guest'}`;
}

function readStoredChat(key: string): ChatItem[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatItem[]).slice(-CHAT_STORAGE_LIMIT) : [];
  } catch {
    return [];
  }
}

function writeStoredChat(key: string, items: ChatItem[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(-CHAT_STORAGE_LIMIT)));
  } catch {
    // Ignore localStorage quota errors for chat history.
  }
}

function buildAiHistory(items: ChatItem[]): NonNullable<AiExpenseRequest['history']> {
  const turns: NonNullable<AiExpenseRequest['history']> = [];
  for (const item of items) {
    if (item.role === 'user') {
      turns.push({ role: 'user', text: item.text.slice(0, 300) });
    } else if (item.role === 'assistant') {
      const text = item.analysis.clarification ?? item.analysis.roast;
      if (text) turns.push({ role: 'assistant', text: text.slice(0, 300) });
    }
  }
  return turns.slice(-10);
}

export default function ChatPage(): JSX.Element {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const actions = useFinanceActions();
  const dashboard = useDashboardSummary();
  const storageKey = chatStorageKey(user?.id);

  const [items, setItems] = useState<ChatItem[]>(() => readStoredChat(storageKey));
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState<AiLanguage>('auto');
  const [busy, setBusy] = useState(false);
  const [typingLabel, setTypingLabel] = useState('Pocket Roast AI is judging your spending');
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [activeRoast, setActiveRoast] = useState<{ id: string; analysis: AiExpenseAnalysis } | null>(null);

  const [manualOpen, setManualOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [manualPending, setManualPending] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [reviewItems, setReviewItems] = useState<StatementTransaction[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [moneySource, setMoneySource] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentReview = reviewItems[reviewIndex];

  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => financeService.getHealth(),
    staleTime: 60_000,
    retry: 0,
  });

  const suggestions = useMemo(() => SUGGESTIONS[language], [language]);

  useEffect(() => {
    setItems(readStoredChat(storageKey));
  }, [storageKey]);

  useEffect(() => {
    writeStoredChat(storageKey, items);
  }, [storageKey, items]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ top: el.scrollHeight, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [items, busy]);

  function appendItem(item: ChatItem): void {
    setItems((current) => [...current, item]);
  }

  async function runExpenseRequest(payload: AiExpenseRequest, userText: string): Promise<void> {
    setBusy(true);
    setTypingLabel('Pocket Roast AI is judging your spending');
    try {
      const response = await financeService.analyzeExpense(payload);
      const { analysis } = response;
      let saved = response.saved;
      let expense = response.expense;
      let savedLocally = false;

      if (!user && analysis.intent === 'expense' && analysis.amount !== null && analysis.description && analysis.category && analysis.expense_date) {
        const localKey = payload.idempotencyKey ?? newIdempotencyKey('local');
        try {
          expense = guestCreateExpense(
            {
              amount: analysis.amount,
              description: analysis.description,
              category: analysis.category,
              date: analysis.expense_date,
            },
            { id: `guest-${localKey}`, source: 'chat' },
          );
          saved = true;
          savedLocally = true;
        } catch (storageError) {
          saved = false;
          expense = null;
          toast.error(storageError instanceof Error ? storageError.message : 'Could not save the expense on this device.');
        }
      }

      if (!user && analysis.intent === 'bonus' && analysis.amount !== null) {
        try {
          const currentAllowance = getGuestSnapshot().allowance;
          if (currentAllowance) {
            guestSetAllowance({
              amount: Math.round((currentAllowance.amount + analysis.amount) * 100) / 100,
              periodType: currentAllowance.periodType,
              startDate: currentAllowance.startDate,
              endDate: currentAllowance.endDate,
            });
          } else {
            guestSetAllowance({
              amount: analysis.amount,
              periodType: 'monthly',
              startDate: null,
              endDate: null,
            });
          }
          saved = true;
          savedLocally = true;
        } catch (storageError) {
          saved = false;
          toast.error(storageError instanceof Error ? storageError.message : 'Could not update allowance on this device.');
        }
      }

      const assistantId = newMessageId();
      appendItem({
        id: assistantId,
        role: 'assistant',
        createdAt: new Date().toISOString(),
        analysis,
        source: response.source,
        saved,
        expense,
        savedLocally,
      });
      setActiveRoast({ id: assistantId, analysis });

      if (user && saved) void queryClient.invalidateQueries({ queryKey: ['finance'] });
    } catch (error) {
      if (isAbortError(error)) return;
      appendItem({
        id: newMessageId(),
        role: 'error',
        createdAt: new Date().toISOString(),
        message: apiErrorMessage(error),
        retry: { kind: 'expense', payload, userText },
      });
    } finally {
      setBusy(false);
    }
  }

  async function runRoastRetry(payload: AiRoastRequest, expense: Expense, savedLocally: boolean): Promise<void> {
    setBusy(true);
    setTypingLabel('Pocket Roast AI is warming up the roast');
    try {
      const response = await financeService.roastExpense(payload);
      appendItem({
        id: newMessageId(),
        role: 'assistant',
        createdAt: new Date().toISOString(),
        analysis: analysisFromRoast(expense, response),
        source: response.source,
        saved: true,
        expense,
        savedLocally,
      });
    } catch (error) {
      if (isAbortError(error)) return;
      appendItem({
        id: newMessageId(),
        role: 'error',
        createdAt: new Date().toISOString(),
        message: `Expense saved${savedLocally ? ' on this device' : ''}, but the roast failed: ${apiErrorMessage(error)}`,
        retry: { kind: 'roast', payload, expense, savedLocally },
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSend(textOverride?: string): Promise<void> {
    if (busy) return;
    const text = (textOverride ?? input).trim();
    if (!text) return;
    if (text.length > LIMITS.maxMessageLength) {
      toast.error(`Keep it under ${LIMITS.maxMessageLength} characters — wallets have short attention spans.`);
      return;
    }
    const summary = dashboard.summary;
    const budgetContext =
      summary?.configured && summary.allowance
        ? {
            allowanceAmount: summary.totalPocketMoney,
            totalSpent: summary.totalSpent,
            remaining: summary.remaining,
            periodType: summary.allowance.periodType,
          }
        : undefined;

    const history = buildAiHistory(items);

    const payload: AiExpenseRequest = {
      message: text,
      language,
      roastMode: 'ultra_savage',
      idempotencyKey: newIdempotencyKey('chat'),
      ...(history.length > 0 ? { history } : {}),
      ...(budgetContext ? { budgetContext } : {}),
    };
    appendItem({ id: newMessageId(), role: 'user', text, createdAt: new Date().toISOString() });
    setInput('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
    await runExpenseRequest(payload, text);
  }

  async function handleRetryError(item: ChatErrorItem): Promise<void> {
    if (busy) return;
    setRetryingId(item.id);
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    try {
      if (item.retry.kind === 'expense') await runExpenseRequest(item.retry.payload, item.retry.userText);
      else await runRoastRetry(item.retry.payload, item.retry.expense, item.retry.savedLocally);
    } finally {
      setRetryingId(null);
    }
  }

  async function handleManualSubmit(inputValues: ExpenseInput, meta: { idempotencyKey: string }): Promise<void> {
    setManualPending(true);
    setManualError(null);
    try {
      const expense = await actions.createExpense(inputValues, { idempotencyKey: meta.idempotencyKey, source: 'manual' });
      const savedLocally = !user;
      setManualOpen(false);
      appendItem({
        id: newMessageId(),
        role: 'user',
        text: `Quick add: ${formatINR(expense.amount)} — ${expense.description} (${expense.category}, ${formatExpenseDate(expense.date)})`,
        createdAt: new Date().toISOString(),
      });

      const roastPayload: AiRoastRequest = {
        amount: expense.amount,
        description: expense.description,
        category: expense.category,
        date: expense.date,
        language,
        roastMode: 'ultra_savage',
      };
      setBusy(true);
      setTypingLabel('Pocket Roast AI is warming up the roast');
      try {
        const roast = await financeService.roastExpense(roastPayload);
        appendItem({
          id: newMessageId(),
          role: 'assistant',
          createdAt: new Date().toISOString(),
          analysis: analysisFromRoast(expense, roast),
          source: roast.source,
          saved: true,
          expense,
          savedLocally,
        });
      } catch (roastError) {
        if (isAbortError(roastError)) return;
        appendItem({
          id: newMessageId(),
          role: 'error',
          createdAt: new Date().toISOString(),
          message: `Expense saved${savedLocally ? ' on this device' : ''}, but the roast failed: ${apiErrorMessage(roastError)}`,
          retry: { kind: 'roast', payload: roastPayload, expense, savedLocally },
        });
      } finally {
        setBusy(false);
      }
    } catch (error) {
      if (isAbortError(error)) return;
      setManualError(apiErrorMessage(error));
    } finally {
      setManualPending(false);
    }
  }

  function handleComposerSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void handleSend();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void handleSend();
    }
  }

  const aiMode = health.data?.ai.mode;

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;
    type AllowedMime = (typeof allowedTypes)[number];
    if (!allowedTypes.includes(file.type as AllowedMime)) {
      toast.error('Please upload a PDF bank statement or a JPG/PNG/WebP slip.');
      return;
    }

    setBusy(true);
    setTypingLabel(file.type === 'application/pdf' ? 'Reading your bank statement…' : 'Scanning your payment slip…');

    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });

      const response = await financeService.uploadStatement({
        fileName: file.name,
        mimeType: file.type as AllowedMime,
        base64Data,
      });
      appendItem({ id: newMessageId(), role: 'user', text: `Uploaded ${file.name}`, createdAt: new Date().toISOString() });
      const unresolved = response.transactions.filter((item) => item.direction === 'debit' && !item.purposeKnown);
      const automatic = response.transactions.filter((item) => !unresolved.includes(item));
      for (const item of automatic) {
        if (item.direction === 'debit') {
          const expense = { amount: item.amount, description: item.description, category: item.category, date: item.date };
          if (user) await financeService.confirmStatementItem({ direction: 'debit', ...expense });
          else guestCreateExpense(expense, { source: 'import' });
        } else if (user) {
          await financeService.confirmStatementItem({ direction: 'credit', amount: item.amount, source: item.description, date: item.date });
        } else {
          const allowance = getGuestSnapshot().allowance;
          guestSetAllowance({ amount: Math.round(((allowance?.amount ?? 0) + item.amount) * 100) / 100, periodType: allowance?.periodType ?? 'monthly', startDate: allowance?.startDate ?? null, endDate: allowance?.endDate ?? null });
        }
      }
      if (user && automatic.length) await queryClient.invalidateQueries({ queryKey: ['finance'] });
      setReviewItems(unresolved);
      setReviewIndex(0);
      setMoneySource('');
      if (response.source === 'mock') toast.info('Demo extraction · not Gemini');
      const statementItem = { id: newMessageId(), role: 'statement' as const, source: response.source, transactions: response.transactions, createdAt: new Date().toISOString() };
      appendItem(statementItem);
      const discretionary = response.transactions.filter((item) => item.direction === 'debit' && !item.necessary);
      const extraTotal = discretionary.reduce((sum, item) => sum + item.amount, 0);
      const biggest = [...discretionary].sort((a, b) => b.amount - a.amount)[0];
      const roast = discretionary.length
        ? `Your wallet watched ${formatINR(extraTotal)} disappear into extras${biggest ? `, led by ${biggest.description} at ${formatINR(biggest.amount)}` : ''}. That statement has more plot twists than your budget.`
        : 'A rare plot twist: no clearly discretionary debits showed up. Your wallet gets a brief moment of peace.';
      setActiveRoast({ id: statementItem.id, analysis: { intent: 'not_expense', amount: null, description: null, category: null, expense_date: null, confidence: 1, detected_language: 'english', detected_script: 'latin', roast, saving_tip: null, clarification: null } });
      if (!response.transactions.length) toast.info('No transactions found in that file.');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  async function confirmReviewItem(accept: boolean): Promise<void> {
    if (!currentReview) return;
    setReviewBusy(true);
    try {
      if (accept && currentReview.direction === 'credit' && !moneySource.trim()) return;
      if (accept && user) {
        await financeService.confirmStatementItem(currentReview.direction === 'debit'
          ? { direction: 'debit', amount: currentReview.amount, description: currentReview.description, category: currentReview.category, date: currentReview.date }
          : { direction: 'credit', amount: currentReview.amount, source: moneySource.trim(), date: currentReview.date });
        await queryClient.invalidateQueries({ queryKey: ['finance'] });
      } else if (accept && currentReview.direction === 'debit') {
        guestCreateExpense({ amount: currentReview.amount, description: currentReview.description, category: currentReview.category, date: currentReview.date }, { source: 'import' });
      } else if (accept) {
        const allowance = getGuestSnapshot().allowance;
        guestSetAllowance({ amount: Math.round(((allowance?.amount ?? 0) + currentReview.amount) * 100) / 100, periodType: allowance?.periodType ?? 'monthly', startDate: allowance?.startDate ?? null, endDate: allowance?.endDate ?? null });
      }
      const next = reviewIndex + 1;
      if (next >= reviewItems.length) {
        setReviewItems([]);
        toast.success('Unclear transactions reviewed. All clear transactions were added automatically.');
      } else setReviewIndex(next);
      setMoneySource('');
    } catch (err) { toast.error(apiErrorMessage(err)); }
    finally { setReviewBusy(false); }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="section-eyebrow">Roast my spending</p>
          <h1 className="mt-1 text-balance text-2xl font-extrabold sm:text-3xl">What did your wallet do today?</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-navy-500">
            Type it naturally — amount, what you bought and when. Clear expenses are saved automatically, roasted, and
            paired with one saving tip.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label htmlFor="chat-language" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-navy-400">
              Language
            </label>
            <select
              id="chat-language"
              className="select !w-auto !py-2 text-xs"
              value={language}
              onChange={(event) => setLanguage(event.target.value as AiLanguage)}
              disabled={busy}
            >
              {AI_LANGUAGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} title={option.hint}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn-secondary !py-2 text-xs" onClick={() => setManualOpen(true)} disabled={busy}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Quick add
          </button>
          <button type="button" className="btn-secondary !py-2 text-xs" onClick={() => setAdvisorOpen(true)} disabled={busy}>
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            Should I buy?
          </button>
          {items.length > 0 ? (
            <button
              type="button"
              className="btn-ghost !px-2.5 !py-2 text-xs"
              onClick={() => setItems([])}
              disabled={busy}
              aria-label="Clear chat history for this session"
              title="Clear chat"
            >
              <Eraser className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </header>

      {aiMode === 'mock' ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-sun-200 bg-sun-50 p-3.5 text-sm text-navy-700" role="status">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-sun-600" aria-hidden="true" />
          <p>
            <span className="font-bold">Demo AI mode (MOCK_AI=true).</span> Replies are simulated by the offline mock
            engine and labelled “Demo AI (mock)” — they are not generated by Gemini.
          </p>
        </div>
      ) : null}

      {aiMode === 'unconfigured' ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <p>
            <span className="font-bold">Gemini is not configured on the API server.</span> Add <code className="rounded bg-white/60 px-1">GEMINI_API_KEY</code> to{' '}
            <code className="rounded bg-white/60 px-1">apps/api/.env</code> (or set <code className="rounded bg-white/60 px-1">MOCK_AI=true</code> for labelled demo mode). Sending a message will show a clear error until then.
          </p>
        </div>
      ) : null}

      <section className="card flex flex-col overflow-hidden" aria-label="Expense chat">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-100 bg-white px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-royal-600 text-white shadow-soft">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-navy">Pocket Roast AI</p>
              <p className="text-[11px] text-navy-400">
                No-mercy roasts · {AI_LANGUAGE_OPTIONS.find((option) => option.value === language)?.label ?? 'Auto'}
              </p>
            </div>
          </div>
          {dashboard.summary?.remaining !== null && dashboard.summary?.remaining !== undefined ? (
            <span className="chip-royal text-xs">
              Remaining: {formatINR(dashboard.summary.remaining)}
            </span>
          ) : null}
        </div>
        <div
          ref={scrollRef}
          className="thin-scrollbar flex max-h-[56vh] min-h-[380px] flex-1 flex-col gap-4 overflow-y-auto scroll-smooth bg-paper/50 p-4 sm:p-5"
          aria-live="polite"
          aria-relevant="additions"
        >
          {items.length === 0 && !busy ? (
            <div className="flex flex-1 flex-col items-center justify-center px-2 py-6 text-center">
              <PiggyMark className="h-14 w-14 animate-float" />
              <h2 className="mt-4 font-display text-xl font-extrabold text-navy sm:text-2xl">Say it like you would text a friend.</h2>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-navy-500">
                Every clear expense gets recorded, roasted and paired with exactly one saving tip. Tap an example or type
                your own below.
              </p>
              <div className="mt-5 flex w-full max-w-xl flex-wrap justify-center gap-2" role="group" aria-label="Example expense messages">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void handleSend(suggestion)}
                    disabled={busy}
                    className="rounded-2xl border border-navy-100 bg-navy-50/70 px-3.5 py-2 text-left text-sm font-medium text-navy-700 transition hover:border-royal-200 hover:bg-royal-50 disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[11px] text-navy-400">Examples only — your roasts are generated fresh for each message.</p>
            </div>
          ) : (
            items.map((item) => (
              <ChatItemView
                key={item.id}
                item={item}
                onRetry={(errorItem) => void handleRetryError(errorItem)}
                retrying={retryingId === item.id}
                hideClarification={activeRoast?.id === item.id}
                onStatementRoast={(statement) => {
                  const discretionary = statement.transactions.filter((transaction) => transaction.direction === 'debit' && !transaction.necessary);
                  const extraTotal = discretionary.reduce((sum, transaction) => sum + transaction.amount, 0);
                  const biggest = [...discretionary].sort((a, b) => b.amount - a.amount)[0];
                  const roast = discretionary.length ? `Your wallet watched ${formatINR(extraTotal)} disappear into extras${biggest ? `, led by ${biggest.description} at ${formatINR(biggest.amount)}` : ''}. That statement has more plot twists than your budget.` : 'A rare plot twist: no clearly discretionary debits showed up. Your wallet gets a brief moment of peace.';
                  setActiveRoast({ id: statement.id, analysis: { intent: 'not_expense', amount: null, description: null, category: null, expense_date: null, confidence: 1, detected_language: 'english', detected_script: 'latin', roast, saving_tip: null, clarification: null } });
                }}
              />
            ))
          )}
          {busy ? <TypingIndicator label={typingLabel} /> : null}
        </div>

        <form onSubmit={handleComposerSubmit} className="border-t border-navy-100 bg-white p-3 sm:p-4">
          {currentReview && <div className="mb-3 rounded-2xl border border-royal-100 bg-royal-50/60 p-4" aria-live="polite">
            <p className="text-xs font-semibold uppercase tracking-wide text-royal-700">Review {reviewIndex + 1} of {reviewItems.length}</p>
            <p className="mt-1 text-lg font-extrabold text-navy">{formatINR(currentReview.amount)} {currentReview.direction === 'debit' ? 'spent' : 'received'}</p>
            {currentReview.direction === 'debit' ? <p className="text-sm text-navy-600">What did you spend this on? We found “{currentReview.description}” ({currentReview.category}) on {currentReview.date}.</p> : <label className="mt-2 block text-sm text-navy-700">Where did you get this money?<input className="input mt-1" value={moneySource} maxLength={120} onChange={(event) => setMoneySource(event.target.value)} placeholder="Allowance, gift, refund…" /></label>}
            <div className="mt-3"><button type="button" className="btn-primary justify-center" disabled={reviewBusy} onClick={() => void confirmReviewItem(true)}>Confirm purpose and add</button></div>
          </div>}
          <label htmlFor="chat-input" className="sr-only">
            Tell me what you spent money on
          </label>
          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => void handleFileUpload(event)}
              aria-label="Upload bank statement PDF or payment slip image"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className="btn-secondary h-[46px] w-[46px] shrink-0 !p-0"
              aria-label="Upload PDF statement or receipt image"
              title="Upload PDF statement or JPG/PNG slip"
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </button>
            <textarea
              id="chat-input"
              ref={inputRef}
              rows={1}
              value={input}
              readOnly={busy}
              onChange={(event) => {
                setInput(event.target.value);
                const el = event.currentTarget;
                el.style.height = 'auto';
                el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder="Tell me what you spent money on..."
              maxLength={LIMITS.maxMessageLength}
              className="input max-h-[140px] min-h-[46px] flex-1 resize-none py-3 leading-relaxed"
              aria-describedby="chat-input-hint"
            />
            <button
              type="submit"
              className="btn-primary h-[46px] w-[46px] shrink-0 !p-0"
              disabled={busy || input.trim().length === 0}
              aria-label="Send expense message"
            >
              <SendHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div id="chat-input-hint" className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-navy-400">
            <span>Enter to send · Shift + Enter for a new line</span>
            <span>{LIMITS.maxMessageLength - input.length} characters left</span>
          </div>
        </form>
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-navy-400">
        Chat messages are processed to extract the expense and are not stored as a chat log. Only the structured expense
        record is saved{savedHint(user)}.
      </p>

      <RoastPopup
        analysis={activeRoast?.analysis ?? null}
        intensity="ultra_savage"
        onClose={() => setActiveRoast(null)}
      />
      <PurchaseAdvisorModal
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        summary={dashboard.summary}
      />
      <ExpenseFormModal
        open={manualOpen}
        onClose={() => {
          if (manualPending) return;
          setManualOpen(false);
          setManualError(null);
        }}
        title="Quick-add an expense"
        description="Prefer a form? Enter the details yourself and we will still bring the roast and a saving tip."
        submitLabel="Save & roast"
        pending={manualPending}
        serverError={manualError}
        onSubmit={handleManualSubmit}
      />
    </div>
  );
}

function savedHint(user: unknown): string {
  return user ? ' to your account' : ' in this browser’s guest storage';
}
