import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { AiExpenseAnalysis, DashboardSummary, Expense } from '@pocket-roast/shared';
import { SummaryCards } from '../components/dashboard/SummaryCards';
import { ExpenseFormModal } from '../components/dashboard/ExpenseFormModal';
import { ChatItemView } from '../components/chat/ChatItemView';
import { MusicPlayer } from '../components/dashboard/MusicPlayer';
import { MusicProvider } from '../contexts/MusicContext';
import { todayLocalIsoDate } from '../lib/format';
import type { ChatAssistantItem, ChatErrorItem } from '../components/chat/types';

const allowance = {
  id: 'a1',
  userId: 'u1',
  amount: 500,
  periodType: 'daily' as const,
  startDate: null,
  endDate: null,
  createdAt: '2026-12-19T00:00:00.000Z',
  updatedAt: '2026-12-19T00:00:00.000Z',
};

function summary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    configured: true,
    active: true,
    allowance,
    period: { start: '2026-12-19', end: '2026-12-19', active: true },
    totalPocketMoney: 500,
    totalSpent: 200,
    remaining: 300,
    expenseCountInPeriod: 2,
    totalExpensesCount: 2,
    today: '2026-12-19',
    currency: 'INR',
    ...overrides,
  };
}

describe('SummaryCards', () => {
  it('shows skeleton cards while loading', () => {
    render(<SummaryCards summary={null} isLoading isError={false} onRetry={vi.fn()} onSetupAllowance={vi.fn()} />);
    expect(screen.getByRole('status', { name: /loading summary/i })).toBeInTheDocument();
    expect(screen.queryByText('Total Pocket Money')).not.toBeInTheDocument();
  });

  it('shows an error state with a working retry', async () => {
    const onRetry = vi.fn();
    render(<SummaryCards summary={null} isLoading={false} isError onRetry={onRetry} onSetupAllowance={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/could not load your dashboard/i);
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('renders pocket money, spent and remaining for an active period', () => {
    render(<SummaryCards summary={summary()} isLoading={false} isError={false} onRetry={vi.fn()} onSetupAllowance={vi.fn()} />);
    expect(screen.getByText('Total Pocket Money')).toBeInTheDocument();
    expect(screen.getByText('Total Spent')).toBeInTheDocument();
    expect(screen.getByText('Remaining Balance')).toBeInTheDocument();
    expect(screen.getByText(/500/)).toBeInTheDocument();
    expect(screen.getByText(/200/)).toBeInTheDocument();
    expect(screen.getByText(/300/)).toBeInTheDocument();
    expect(screen.getByText('60% left')).toBeInTheDocument();
    expect(screen.queryByText('Over budget')).not.toBeInTheDocument();
  });

  it('highlights overspending clearly', () => {
    render(
      <SummaryCards
        summary={summary({ totalSpent: 700, remaining: -200, expenseCountInPeriod: 4 })}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        onSetupAllowance={vi.fn()}
      />,
    );
    expect(screen.getByText('Over budget')).toBeInTheDocument();
    expect(screen.getByText(/over budget by/i)).toBeInTheDocument();
  });

  it('handles unconfigured allowances and offers setup', async () => {
    const onSetupAllowance = vi.fn();
    render(
      <SummaryCards
        summary={summary({
          configured: false,
          active: false,
          allowance: null,
          period: null,
          totalPocketMoney: 0,
          totalSpent: 0,
          remaining: null,
          expenseCountInPeriod: 0,
        })}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        onSetupAllowance={onSetupAllowance}
      />,
    );
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.getByText('No allowance configured yet')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /set up allowance/i }));
    expect(onSetupAllowance).toHaveBeenCalledOnce();
  });
});

describe('ExpenseFormModal', () => {
  it('validates fields before submitting', async () => {
    const onSubmit = vi.fn();
    render(
      <ExpenseFormModal
        open
        onClose={vi.fn()}
        title="Add an expense"
        submitLabel="Save expense"
        onSubmit={onSubmit}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }));
    expect(screen.getByText('Amount must be greater than zero')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits parsed values with a reusable idempotency key', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <ExpenseFormModal
        open
        onClose={vi.fn()}
        title="Add an expense"
        submitLabel="Save expense"
        onSubmit={onSubmit}
      />,
    );
    await userEvent.type(screen.getByLabelText(/amount/i), '150');
    await userEvent.type(screen.getByLabelText(/what did you spend it on/i), '  Momos with friends  ');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'Snacks');
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }));

    expect(onSubmit).toHaveBeenCalledOnce();
    const [input, meta] = onSubmit.mock.calls[0] as [{ amount: number; description: string; category: string; date: string }, { idempotencyKey: string }];
    expect(input).toEqual({ amount: 150, description: 'Momos with friends', category: 'Snacks', date: todayLocalIsoDate() });
    expect(meta.idempotencyKey).toMatch(/^expense-[A-Za-z0-9-]+$/);
  });

  it('pre-fills values when editing an existing expense', () => {
    const expense: Expense = {
      id: 'e1',
      userId: 'u1',
      amount: 250,
      description: 'Auto fare',
      category: 'Transport',
      date: '2026-12-18',
      source: 'manual',
      createdAt: '2026-12-18T10:00:00.000Z',
      updatedAt: '2026-12-18T10:00:00.000Z',
    };
    render(
      <ExpenseFormModal open onClose={vi.fn()} title="Edit expense" initial={expense} onSubmit={vi.fn()} />,
    );
    expect(screen.getByLabelText(/amount/i)).toHaveValue(250);
    expect(screen.getByLabelText(/what did you spend it on/i)).toHaveValue('Auto fare');
    expect(screen.getByLabelText('Category')).toHaveValue('Transport');
    expect(screen.getByLabelText('Date')).toHaveValue('2026-12-18');
  });
});

describe('ChatItemView', () => {
  const analysis: AiExpenseAnalysis = {
    intent: 'expense',
    amount: 100,
    description: 'Momos',
    category: 'Food',
    expense_date: '2026-12-19',
    detected_language: 'hinglish',
    detected_script: 'latin',
    roast: '₹100 on momos? Your wallet just filed a missing person report.',
    saving_tip: 'Share a plate with a friend next time.',
    confidence: 0.93,
    clarification: null,
  };
  const expense: Expense = {
    id: 'guest-1',
    userId: null,
    amount: 100,
    description: 'Momos',
    category: 'Food',
    date: '2026-12-19',
    source: 'chat',
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
  };
  const assistant: ChatAssistantItem = {
    id: 'm1',
    role: 'assistant',
    createdAt: '2026-12-19T10:00:00.000Z',
    analysis,
    source: 'mock',
    saved: true,
    expense,
    savedLocally: true,
  };

  it('renders roast, extraction, one saving tip and mock labelling for a saved guest expense', () => {
    render(
      <MemoryRouter>
        <ChatItemView item={assistant} onRetry={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Saved on this device')).toBeInTheDocument();
    expect(screen.getByText('Demo AI (mock) · not Gemini')).toBeInTheDocument();
    expect(screen.getByText(analysis.roast)).toBeInTheDocument();
    expect(screen.getByText('One saving tip')).toBeInTheDocument();
    expect(screen.getByText(analysis.saving_tip!)).toBeInTheDocument();
    expect(screen.getByText('Momos')).toBeInTheDocument();
    expect(screen.getByText('Food')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view in dashboard/i })).toHaveAttribute('href', '/dashboard');
  });

  it('renders clarification requests without a saving tip', () => {
    const clarification: ChatAssistantItem = {
      ...assistant,
      saved: false,
      expense: null,
      analysis: {
        ...analysis,
        intent: 'clarification_required',
        amount: null,
        description: null,
        category: null,
        expense_date: null,
        saving_tip: null,
        roast: 'Nice try, but my calculator needs a number.',
        clarification: 'How much did you spend, in rupees? I will not guess your money.',
      },
    };
    render(
      <MemoryRouter>
        <ChatItemView item={clarification} onRetry={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Needs one detail')).toBeInTheDocument();
    expect(screen.getByText('How much did you spend, in rupees? I will not guess your money.')).toBeInTheDocument();
    expect(screen.queryByText('One saving tip')).not.toBeInTheDocument();
    expect(screen.queryByText('Not saved')).not.toBeInTheDocument();
  });

  it('labels Gemini responses and offers retry on errors', async () => {
    const onRetry = vi.fn();
    const errorItem: ChatErrorItem = {
      id: 'err1',
      role: 'error',
      createdAt: '2026-12-19T10:00:00.000Z',
      message: 'The AI service is unavailable right now. Please try again in a moment.',
      retry: {
        kind: 'expense',
        payload: { message: 'I spent 100 on momos', language: 'auto', roastMode: 'savage', idempotencyKey: 'chat-key-0001' },
        userText: 'I spent 100 on momos',
      },
    };
    render(
      <MemoryRouter>
        <ChatItemView item={errorItem} onRetry={onRetry} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/did not go through/i);
    await userEvent.click(screen.getByRole('button', { name: /retry request/i }));
    expect(onRetry).toHaveBeenCalledWith(errorItem);

    render(
      <MemoryRouter>
        <ChatItemView item={{ ...assistant, source: 'gemini' }} onRetry={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getAllByText('Gemini AI').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Demo AI (mock) · not Gemini')).not.toBeInTheDocument();
  });
});

describe('MusicPlayer', () => {
  it('starts disabled, never autoplays, and responds to user controls', async () => {
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    const loadSpy = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    const user = userEvent.setup();

    render(
      <MusicProvider>
        <MusicPlayer />
      </MusicProvider>,
    );

    const collapsed = screen.getByRole('button', { name: /open music player/i });
    expect(collapsed).toHaveTextContent(/Lo-fi · Off/i);
    expect(playSpy).not.toHaveBeenCalled();

    await user.click(collapsed);
    expect(screen.getByText('Music mood')).toBeInTheDocument();
    expect(screen.getAllByText('Lo-fi — study & discipline').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Slow Steps')).toBeInTheDocument();
    expect(screen.getByText(/CC0 1.0/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play music' })).not.toBeInTheDocument();
    expect(playSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Enable music' }));
    const playButton = screen.getByRole('button', { name: 'Play music' });
    expect(playSpy).not.toHaveBeenCalled();

    await user.click(playButton);
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Pause music' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Preview a music mood'), 'orchestral');
    expect(screen.getByLabelText('Preview a music mood')).toHaveValue('orchestral');
    expect(screen.getAllByText('Epic orchestral — savings milestones').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Coins of Victory')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pause music' }));
    expect(pauseSpy).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Disable music' }));
    expect(screen.getByRole('button', { name: 'Enable music' })).toBeInTheDocument();

    playSpy.mockRestore();
    pauseSpy.mockRestore();
    loadSpy.mockRestore();
  });
});
