import { Flame, MessageSquareText, PiggyBank } from 'lucide-react';

const STEPS = [
  {
    number: '01',
    title: 'Tell us what you spent.',
    description: 'Type it like you would text a friend — “I spent ₹100 on momos today.” Typing works in English, Hinglish, বাংলা or Roman Bengali.',
    icon: MessageSquareText,
    accent: 'bg-royal-50 text-royal-600',
  },
  {
    number: '02',
    title: 'Get roasted by AI.',
    description: 'Gemini pulls out the amount, item, category and date, saves it automatically and serves a personalised roast in your language.',
    icon: Flame,
    accent: 'bg-sun-50 text-sun-600',
  },
  {
    number: '03',
    title: 'Learn to save money.',
    description: 'Every expense comes with exactly one realistic saving tip, plus a dashboard that shows what is left before your wallet gets dramatic.',
    icon: PiggyBank,
    accent: 'bg-emerald-50 text-emerald-600',
  },
] as const;

export function HowItWorks(): JSX.Element {
  return (
    <section id="how-it-works" className="scroll-mt-24 py-20 sm:py-28">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="section-eyebrow">How it works</p>
          <h2 className="mt-3 text-balance text-3xl font-extrabold sm:text-4xl">Three steps from “oops” to “oh, I see it now.”</h2>
          <p className="mt-4 text-base leading-relaxed text-navy-500">
            No spreadsheets, no lectures, no judgement about how much pocket money you get.
          </p>
        </div>

        <ol className="relative mt-14 grid gap-5 md:grid-cols-3 md:gap-6">
          <div className="pointer-events-none absolute left-[16%] right-[16%] top-9 hidden border-t-2 border-dashed border-navy-200 md:block" aria-hidden="true" />
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.number} className="card relative p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className={`grid h-12 w-12 place-items-center rounded-2xl ${step.accent}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-3xl font-extrabold tracking-tight text-navy-100" aria-hidden="true">
                    {step.number}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-500">{step.description}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
