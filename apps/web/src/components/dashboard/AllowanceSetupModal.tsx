import { useEffect, useId, useState, type FormEvent } from 'react';
import { AlertCircle, CalendarRange, Check, Loader2 } from 'lucide-react';
import {
  ALLOWANCE_PERIOD_OPTIONS,
  allowanceInputSchema,
  type Allowance,
  type AllowanceInput,
  type AllowancePeriodType,
} from '@pocket-roast/shared';
import { Modal } from '../ui/Modal';
import { todayLocalIsoDate } from '../../lib/format';

interface AllowanceSetupModalProps {
  open: boolean;
  onClose: () => void;
  current: Allowance | null;
  pending?: boolean;
  serverError?: string | null;
  onSubmit: (input: AllowanceInput) => Promise<void> | void;
}

type FieldErrors = Partial<Record<'amount' | 'startDate' | 'endDate' | 'periodType', string>>;

export function AllowanceSetupModal({
  open,
  onClose,
  current,
  pending = false,
  serverError = null,
  onSubmit,
}: AllowanceSetupModalProps): JSX.Element {
  const formId = useId();
  const [amount, setAmount] = useState('');
  const [periodType, setPeriodType] = useState<AllowancePeriodType>('monthly');
  const [startDate, setStartDate] = useState(todayLocalIsoDate());
  const [endDate, setEndDate] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (!open) return;
    setAmount(current ? String(current.amount) : '');
    setPeriodType(current?.periodType ?? 'monthly');
    setStartDate(current?.startDate ?? todayLocalIsoDate());
    setEndDate(current?.endDate ?? '');
    setErrors({});
  }, [open, current]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = allowanceInputSchema.safeParse({
      amount: Number(amount.replace(/,/g, '')),
      periodType,
      startDate: periodType === 'custom' ? startDate : null,
      endDate: periodType === 'custom' ? endDate : null,
    });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'amount' || key === 'startDate' || key === 'endDate' || key === 'periodType') {
          if (!next[key]) next[key] = issue.message;
        }
      }
      setErrors(next);
      return;
    }
    setErrors({});
    await onSubmit(parsed.data);
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={current ? 'Update your pocket money' : 'Set up your pocket money'}
      description="Choose how much you get and how often. We calculate what is left using Indian Standard Time."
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
              'Save allowance'
            )}
          </button>
        </div>
      }
    >
      {serverError ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <p>{serverError}</p>
        </div>
      ) : null}

      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label htmlFor={`${formId}-amount`} className="label">
            Pocket money amount (INR)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-navy-400" aria-hidden="true">
              ₹
            </span>
            <input
              id={`${formId}-amount`}
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              className="input pl-8"
              placeholder="2000"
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

        <fieldset>
          <legend className="label">How often do you get it?</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {ALLOWANCE_PERIOD_OPTIONS.map((option) => {
              const selected = periodType === option.value;
              return (
                <label
                  key={option.value}
                  className={`relative flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                    selected ? 'border-royal-400 bg-royal-50 ring-2 ring-royal-100' : 'border-navy-200 bg-white hover:border-royal-200 hover:bg-royal-50/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="periodType"
                    value={option.value}
                    checked={selected}
                    onChange={() => setPeriodType(option.value)}
                    className="sr-only"
                  />
                  <span
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                      selected ? 'border-royal-600 bg-royal-600 text-white' : 'border-navy-300 bg-white'
                    }`}
                    aria-hidden="true"
                  >
                    {selected ? <Check className="h-3 w-3" /> : null}
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-navy">{option.label}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-navy-500">{option.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {errors.periodType ? <p className="field-error">{errors.periodType}</p> : null}
        </fieldset>

        {periodType === 'custom' ? (
          <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-4">
            <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-navy-500">
              <CalendarRange className="h-4 w-4" aria-hidden="true" />
              Custom period
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${formId}-start`} className="label">
                  Start date
                </label>
                <input
                  id={`${formId}-start`}
                  type="date"
                  className="input"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  aria-invalid={Boolean(errors.startDate) || undefined}
                  required
                />
                {errors.startDate ? <p className="field-error">{errors.startDate}</p> : null}
              </div>
              <div>
                <label htmlFor={`${formId}-end`} className="label">
                  End date
                </label>
                <input
                  id={`${formId}-end`}
                  type="date"
                  className="input"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  aria-invalid={Boolean(errors.endDate) || undefined}
                  required
                />
                {errors.endDate ? <p className="field-error">{errors.endDate}</p> : null}
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-navy-500">
              The allowance counts as active only on days inside this range. Outside it, your remaining balance shows as “—”.
            </p>
          </div>
        ) : (
          <p className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3.5 text-xs leading-relaxed text-navy-500">
            {periodType === 'daily'
              ? 'Your period resets every day at midnight IST.'
              : periodType === 'weekly'
                ? 'Your period runs Monday to Sunday (IST) and resets every Monday.'
                : 'Your period runs from the 1st to the last day of the calendar month (IST).'}
          </p>
        )}
      </form>
    </Modal>
  );
}
