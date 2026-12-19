import { Link } from 'react-router-dom';

export function PiggyMark({ className = 'h-9 w-9' }: { className?: string }): JSX.Element {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Pocket Roast AI logo">
      <defs>
        <linearGradient id="pr-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f4bd8" />
          <stop offset="1" stopColor="#7d93fa" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#pr-logo-bg)" />
      <path d="M20 24c0-6.5 4.6-10 12-10s12 3.5 12 10" fill="none" stroke="#ffc93c" strokeWidth="5" strokeLinecap="round" />
      <circle cx="32" cy="37" r="17" fill="#ffb3c4" />
      <ellipse cx="46" cy="39" rx="6.5" ry="5.5" fill="#ff9fb2" />
      <circle cx="48" cy="38" r="1.5" fill="#7a3346" />
      <circle cx="49.5" cy="41" r="1.5" fill="#7a3346" />
      <circle cx="27" cy="34" r="2.1" fill="#0b1a3d" />
      <circle cx="37" cy="33" r="2.1" fill="#0b1a3d" />
      <rect x="25" y="21" width="14" height="3.4" rx="1.7" fill="#0b1a3d" />
      <circle cx="17" cy="42" r="3.2" fill="#ff9fb2" />
    </svg>
  );
}

export function Logo({ to = '/', compact = false }: { to?: string; compact?: boolean }): JSX.Element {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-400 focus-visible:ring-offset-2" aria-label="Pocket Roast AI home">
      <PiggyMark className={compact ? 'h-8 w-8' : 'h-9 w-9'} />
      <span className="flex items-baseline gap-1 font-display text-lg font-extrabold tracking-tight text-navy">
        Pocket Roast
        <span className="rounded-md bg-sun-300 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-navy">AI</span>
      </span>
    </Link>
  );
}
