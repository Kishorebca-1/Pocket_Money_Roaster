import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { CATEGORIES, LIMITS, expenseInputSchema, type Category, type Expense, type ExpenseInput } from '@pocket-roast/shared';
import { Modal } from '../ui/Modal';
import { todayLocalIsoDate } from '../../lib/format';
import { newIdempotencyKey } from '../../lib/idempotency';

interface ExpenseFormModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  submitLabel?: string;
  initial?: Expense | null;
  pending?: boolean;
  serverError?: string | null;
  onSubmit: (input: ExpenseInput, meta: { idempotencyKey: string }) => Promise<void> | void;
}

type FieldErrors = Partial<Record<'amount' | 'description' | 'category' | 'date', string>>;

export function ExpenseFormModal({
  open,
  onClose,
  title,
  description,
  submitLabel = 'Save expense',
  initial = null,
  pending = false,
  serverError = null,
  onSubmit,
}: ExpenseFormModalProps): JSX.Element {
  const formId = useId();
  const [amount, setAmount] = useState('');
  const [expenseDescription, setExpenseDescription] = useState('');
  const [category, setCategory] = useState<Category>('Food');
  const [date, setDate] = useState(todayLocalIsoDate());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(newIdempotencyKey('expense'));

  const initialKey = useMemo(
    () => (initial ? `${initial.id}|${initial.amount}|${initial.description}|${initial.category}|${initial.date}` : 'new'),
    [initial],
  );

  useEffect(() => {
    if (!open) return;
    setAmount(initial ? String(initial.amount) : '');
    setExpenseDescription(initial ? initial.description : '');
    setCategory(initial ? initial.category : 'Food');
    setDate(initial ? initial.date : todayLocalIsoDate());
    setErrors({});
    setLocalError(null);
    idempotencyKeyRef.current = newIdempotencyKey('expense');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKey]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setLocalError(null);
    const parsed = expenseInputSchema.safeParse({
      amount: Number(amount.replace(/,/g, '')),
      description: expenseDescription,
      category,
      date,
    });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'amount' || key === 'description' || key === 'category' || key === 'date') {
          if (!nextErrors[key]) nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    await onSubmit(parsed.data, { idempotencyKey: idempotencyKeyRef.current });
  }

  const errorMessage = localError ?? serverError;

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={title}
      description={description}
      closeOnBackdrop={!pending}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={pending}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn-primary" disabled={pending}>
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              submitLabel
            )}
          </button>
        </div>
      }
    >
      {errorMessage ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <p>{errorMessage}</p>
        </div>
      ) : null}

      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor={`${formId}-amount`} className="label">
            Amount (INR)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-navy-400" aria-hidden="true">
              ₹
            </span>
            <input
              id={`${formId}-amount`}
              inputMode="decimal"
              type="number"
              step="0.01"
              min="0.01"
              max={LIMITS.maxAmount}
              className="input pl-8"
              placeholder="100"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              aria-invalid={Boolean(errors.amount) || undefined}
              aria-describedby={errors.amount ? `${formId}-amount-error` : undefined}
              required
            />
          </div>
          {errors.amount ? (
            <p id={`${formId}-amount-error`} className="field-error">
              {errors.amount}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor={`${formId}-description`} className="label">
            What did you spend it on?
          </label>
          <input
            id={`${formId}-description`}
            type="text"
            className="input"
            placeholder="e.g. Momos with friends"
            maxLength={LIMITS.maxDescriptionLength}
            value={expenseDescription}
            onChange={(event) => setExpenseDescription(event.target.value)}
            aria-invalid={Boolean(errors.description) || undefined}
            aria-describedby={errors.description ? `${formId}-description-error` : undefined}
            required
          />
          <div className="mt-1.5 flex items-center justify-between">
            {errors.description ? (
              <p id={`${formId}-description-error`} className="field-error mt-0">
                {errors.description}
              </p>
            ) : (
              <span />
            )}
            <span className="text-[11px] text-navy-400">
              {expenseDescription.trim().length}/{LIMITS.maxDescriptionLength}
            </span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${formId}-category`} className="label">
              Category
            </label>
            <select
              id={`${formId}-category`}
              className="select"
              value={category}
              onChange={(event) => setCategory(event.target.value as Category)}
              aria-invalid={Boolean(errors.category) || undefined}
            >
              {CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {errors.category ? <p className="field-error">{errors.category}</p> : null}
          </div>
          <div>
            <label htmlFor={`${formId}-date`} className="label">
              Date
            </label>
            <input
              id={`${formId}-date`}
              type="date"
              className="input"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              aria-invalid={Boolean(errors.date) || undefined}
              aria-describedby={errors.date ? `${formId}-date-error` : undefined}
              required
            />
            {errors.date ? (
              <p id={`${formId}-date-error`} className="field-error">
                {errors.date}
              </p>
            ) : null}
          </div>
        </div>
      </form>
    </Modal>
  );
}
