import { useState } from 'react';
import { AlertCircle, DownloadCloud, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useGuestData, useFinanceActions } from '../../hooks/useFinance';
import { guestClearData, guestHasData } from '../../lib/guestStore';
import { apiErrorMessage } from '../../lib/api';
import { celebrateImport } from '../../lib/confetti';
import { useToast } from '../../contexts/ToastContext';
import { formatINR } from '../../lib/format';

interface ImportGuestDataDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ImportGuestDataDialog({ open, onClose }: ImportGuestDataDialogProps): JSX.Element {
  const guestData = useGuestData();
  const actions = useFinanceActions();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasData = guestHasData(guestData);
  const total = guestData.expenses.reduce((sum, expense) => sum + expense.amount, 0);

  async function handleImport(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      const result = await actions.importGuestData({
        expenses: guestData.expenses.map((expense) => ({
          amount: expense.amount,
          description: expense.description,
          category: expense.category,
          date: expense.date,
        })),
        allowance: guestData.allowance
          ? {
              amount: guestData.allowance.amount,
              periodType: guestData.allowance.periodType,
              startDate: guestData.allowance.startDate,
              endDate: guestData.allowance.endDate,
            }
          : null,
      });
      guestClearData();
      celebrateImport();
      toast.success(
        result.imported > 0
          ? `Imported ${result.imported} ${result.imported === 1 ? 'expense' : 'expenses'} into your account.`
          : 'Those guest records were already in your account.',
      );
      onClose();
    } catch (unknownError) {
      setError(apiErrorMessage(unknownError));
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      title="Bring your guest expenses with you?"
      description="We found records saved on this browser. You choose whether to import them — nothing is uploaded unless you say yes."
      size="sm"
      closeOnBackdrop={!pending}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={pending}>
            Not now
          </button>
          <button type="button" className="btn-primary" onClick={handleImport} disabled={pending || !hasData}>
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Importing…
              </>
            ) : (
              <>
                <DownloadCloud className="h-4 w-4" aria-hidden="true" />
                Import to my account
              </>
            )}
          </button>
        </div>
      }
    >
      {error ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}

      {hasData ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Guest expenses</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-navy">{guestData.expenses.length}</p>
              <p className="text-xs text-navy-500">worth {formatINR(total)}</p>
            </div>
            <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Pocket money</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-navy">
                {guestData.allowance ? formatINR(guestData.allowance.amount) : '—'}
              </p>
              <p className="text-xs text-navy-500">
                {guestData.allowance ? `${guestData.allowance.periodType} allowance` : 'not set in guest mode'}
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-navy-500">
            Importing copies these records into your account and clears them from this browser. If you choose “Not now”,
            they stay on this device and we will ask again next time you log in.
          </p>
        </div>
      ) : (
        <p className="text-sm text-navy-600">There is no guest data left on this browser to import.</p>
      )}
    </Modal>
  );
}
