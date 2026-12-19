import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PiggyMark } from '../ui/Logo';
import { PiggyFallback } from '../landing/PiggyFallback';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps): JSX.Element {
  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden overflow-hidden bg-navy-gradient p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <Link to="/" className="inline-flex w-fit items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun-300">
          <PiggyMark className="h-9 w-9" />
          <span className="font-display text-lg font-extrabold tracking-tight text-white">
            Pocket Roast <span className="rounded-md bg-sun-300 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-navy">AI</span>
          </span>
        </Link>

        <div className="max-w-md">
          <h2 className="font-display text-4xl font-extrabold leading-tight text-white">
            Your wallet called.
            <br />
            It wants answers.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-royal-100">
            Track your spending, get roasted by AI and learn to save money without boring financial lectures.
          </p>
          <div className="mt-8 overflow-hidden rounded-3xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <PiggyFallback className="max-h-64" />
          </div>
        </div>

        <p className="text-xs text-royal-100/70">Hinglish · বাংলা · Roman Bengali · Built for Indian students</p>
      </aside>

      <main className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:overflow-y-auto lg:px-16">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-600 transition hover:text-navy lg:hidden">
            <span className="inline-flex items-center gap-2">
              <PiggyMark className="h-8 w-8" />
              <span className="font-display font-extrabold text-navy">Pocket Roast</span>
            </span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-navy-500 transition hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-400">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-navy-500">{subtitle}</p>
          <div className="mt-7">{children}</div>
          {footer ? <div className="mt-6 text-center text-sm text-navy-500">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
