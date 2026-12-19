import { Flame, Lightbulb, MapPin, Sparkles } from 'lucide-react';
import { CategoryBadge } from '../ui/CategoryBadge';
import { formatINR } from '../../lib/format';

export function SampleRoast(): JSX.Element {
  return (
    <section className="scroll-mt-24 py-4 sm:py-8" aria-label="Sample roast conversation">
      <div className="container-page">
        <div className="overflow-hidden rounded-[2rem] bg-navy-gradient p-6 text-white shadow-lift sm:p-10 lg:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.05fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-sun-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                A real preview
              </span>
              <h2 className="mt-5 text-balance font-display text-3xl font-extrabold text-white sm:text-4xl">
                Roasted in your language. Useful in the same breath.
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-royal-100">
                Pocket Roast AI understands Hinglish, Bengali script and Roman Bengali. Tell it what you spent, and it
                handles the receipt — then delivers a laugh and one saving tip you can actually use.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-royal-100">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/20 text-emerald-300">
                    ✓
                  </span>
                  Automatically records clear expenses — no extra forms
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/20 text-emerald-300">
                    ✓
                  </span>
                  Asks before guessing when the amount is missing
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/20 text-emerald-300">
                    ✓
                  </span>
                  Three roast intensities: friendly, savage and ultra savage
                </li>
              </ul>
            </div>

            <div className="rounded-[1.75rem] border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:p-5">
              <div className="mb-4 flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-royal-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  Pocket Roast AI
                </div>
                <span className="chip-sun border-sun-300/30 bg-sun-300/15 text-sun-200">
                  <Flame className="h-3 w-3" aria-hidden="true" />
                  Savage mode
                </span>
              </div>

              <div className="space-y-3">
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-royal-500 px-4 py-3 text-sm font-medium text-white shadow-soft">
                  I spent ₹100 on momos today.
                </div>

                <div className="max-w-[95%] rounded-2xl rounded-bl-md bg-white p-4 text-navy shadow-card sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-sun-100 text-sun-600">
                      <Flame className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400">The roast</p>
                      <p className="mt-1 text-sm font-medium leading-relaxed">
                        ₹100 on momos? Your wallet just filed a missing person report. Delicious choice — terrible alibi.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-2xl border border-navy-100 bg-navy-50/70 p-3">
                    <span className="chip bg-white font-bold text-navy">{formatINR(100)}</span>
                    <CategoryBadge category="Food" />
                    <span className="chip bg-white">Momos</span>
                    <span className="chip bg-white">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      Today
                    </span>
                    <span className="chip-success ml-auto">Saved automatically</span>
                  </div>

                  <div className="mt-3 flex items-start gap-3 rounded-2xl border border-sun-200 bg-sun-50 p-3.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-sun-200/70 text-sun-600">
                      <Lightbulb className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-sun-600">One saving tip</p>
                      <p className="mt-1 text-sm leading-relaxed text-navy-700">
                        Share a plate with a friend next time — same momo craving, half the damage.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-4 px-1 text-center text-[11px] text-royal-100/70">Illustrative example conversation. Your roasts are generated fresh.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
