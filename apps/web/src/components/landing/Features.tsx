import {
  Flame,
  Languages,
  LayoutDashboard,
  Lightbulb,
  ScanText,
  Swords,
  type LucideIcon,
} from 'lucide-react';

const FEATURES: ReadonlyArray<{ title: string; description: string; icon: LucideIcon; tint: string }> = [
  {
    title: 'AI Expense Recognition',
    description: 'Say “auto to college, ₹25” and the amount, item, category and date are extracted and saved for you.',
    icon: ScanText,
    tint: 'bg-royal-50 text-royal-600',
  },
  {
    title: 'Funny AI Roasts',
    description: 'Every purchase gets a personalised roast in friendly, savage or ultra savage mode. The jokes target the spend, never you.',
    icon: Flame,
    tint: 'bg-orange-50 text-orange-600',
  },
  {
    title: 'Personal Saving Tips',
    description: 'Exactly one realistic tip per expense — small moves like sharing a plate or pausing a purchase for 24 hours.',
    icon: Lightbulb,
    tint: 'bg-sun-50 text-sun-600',
  },
  {
    title: 'Bengali and Hinglish Support',
    description: 'Type in English, Hinglish, বাংলা or Roman Bengali. Auto-detect handles the language; you can also pick one explicitly.',
    icon: Languages,
    tint: 'bg-emerald-50 text-emerald-600',
  },
  {
    title: 'Spending Dashboard',
    description: 'Set your pocket money as daily, weekly, monthly or a custom range and see exactly what is left for this period.',
    icon: LayoutDashboard,
    tint: 'bg-sky-50 text-sky-600',
  },
  {
    title: 'Anime Motivation',
    description: 'Five original anime-inspired mentors step in when you overspend, bounce back or hit a savings milestone.',
    icon: Swords,
    tint: 'bg-violet-50 text-violet-600',
  },
];

export function Features(): JSX.Element {
  return (
    <section id="features" className="scroll-mt-24 py-20 sm:py-28">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="section-eyebrow">Features</p>
          <h2 className="mt-3 text-balance text-3xl font-extrabold sm:text-4xl">Everything your pocket money wishes you had.</h2>
          <p className="mt-4 text-base leading-relaxed text-navy-500">
            Built for school and college students in India — quick to use between classes, honest about your balance.
          </p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.title} className="card group p-6 transition duration-300 hover:-translate-y-1 hover:shadow-lift">
                <span className={`grid h-12 w-12 place-items-center rounded-2xl ${feature.tint} transition group-hover:scale-105`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-bold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-500">{feature.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
