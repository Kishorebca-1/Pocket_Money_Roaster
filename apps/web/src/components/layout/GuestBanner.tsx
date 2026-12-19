import { Link } from 'react-router-dom';
import { HardDrive, Info } from 'lucide-react';

export function GuestBanner(): JSX.Element {
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-royal-200 bg-royal-50/80 p-4 sm:flex-row sm:items-center sm:justify-between" role="region" aria-label="Guest mode notice">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-royal-600 shadow-sm">
          <HardDrive className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-navy">
            Guest mode
            <span className="chip-sun !py-0.5">
              <Info className="h-3 w-3" aria-hidden="true" />
              Not synced
            </span>
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-navy-600">
            Your expenses and allowance stay in this browser only (localStorage) — they do not sync across devices and
            are never uploaded silently. Create an account and we will offer to import them.
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link to="/login" className="btn-secondary btn-sm">
          Login
        </Link>
        <Link to="/signup" className="btn-primary btn-sm">
          Create account
        </Link>
      </div>
    </div>
  );
}
