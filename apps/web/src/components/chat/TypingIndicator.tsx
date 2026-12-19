import { Flame } from 'lucide-react';

export function TypingIndicator({ label = 'Pocket Roast AI is judging your spending' }: { label?: string }): JSX.Element {
  return (
    <div className="flex items-start gap-2.5" role="status" aria-live="polite">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-royal-600 text-white shadow-soft">
        <Flame className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="rounded-2xl rounded-tl-md border border-navy-100 bg-white px-4 py-3 shadow-sm">
        <span className="flex items-center gap-2 text-xs font-medium text-navy-500">
          <span className="flex items-center gap-1" aria-hidden="true">
            <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-royal-500" style={{ animationDelay: '0ms' }} />
            <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-royal-500" style={{ animationDelay: '160ms' }} />
            <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-royal-500" style={{ animationDelay: '320ms' }} />
          </span>
          {label}…
        </span>
      </div>
    </div>
  );
}
