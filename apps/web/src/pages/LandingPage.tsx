import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Heart, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Hero3D } from '../components/landing/Hero3D';
import { Navbar } from '../components/landing/Navbar';
import { HowItWorks } from '../components/landing/HowItWorks';
import { SampleRoast } from '../components/landing/SampleRoast';
import { Features } from '../components/landing/Features';
import { Logo } from '../components/ui/Logo';

export default function LandingPage(): JSX.Element {
  const navigate = useNavigate();
  const { user, continueAsGuest } = useAuth();

  function handleGuest(): void {
    continueAsGuest();
    navigate('/chat');
  }

  return (
    <div className="min-h-screen bg-paper">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lift"
      >
        Skip to content
      </a>
      <Navbar />

      <main id="main">
        <section className="relative overflow-hidden pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pb-28">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-hero-glow" aria-hidden="true" />
          <div className="pointer-events-none absolute -left-24 top-24 -z-10 h-72 w-72 rounded-full bg-sun-200/40 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-24 bottom-0 -z-10 h-80 w-80 rounded-full bg-royal-200/50 blur-3xl" aria-hidden="true" />

          <div className="container-page grid items-center gap-12 lg:grid-cols-[1.02fr_1fr] lg:gap-10">
            <div className="animate-fade-up text-center lg:text-left">
              <span className="inline-flex items-center gap-2 rounded-full border border-royal-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-royal-700 shadow-sm backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-sun-500" aria-hidden="true" />
                AI pocket-money companion for students
              </span>

              <h1 className="mt-6 text-balance font-display text-[2.5rem] font-extrabold leading-[1.05] tracking-tight text-navy sm:text-6xl lg:text-[4rem]">
                Your wallet called.{' '}
                <span className="relative inline-block text-royal-600">
                  It wants answers.
                  <svg className="absolute -bottom-2 left-0 h-3 w-full text-sun-400" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M3 9c60-7 130-8 294-3" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>

              <p className="mx-auto mt-6 max-w-xl text-balance text-base leading-relaxed text-navy-500 sm:text-lg lg:mx-0">
                Track your spending, get roasted by AI and learn to save money without boring financial lectures.
              </p>

              <div className="mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:flex-wrap sm:items-center lg:justify-start">
                <button type="button" onClick={handleGuest} className="btn-primary btn-lg">
                  Try as Guest
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link to="/signup" className="btn-secondary btn-lg">
                  Create Account
                </Link>
                <Link to="/login" className="btn-ghost btn-lg">
                  Login
                </Link>
              </div>

              <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-navy-500 lg:justify-start">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  No sign-up needed for guest mode
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Hinglish · বাংলা · Roman Bengali
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Guest data stays on your device
                </li>
              </ul>
            </div>

            <div className="animate-fade-up [animation-delay:120ms]">
              <Hero3D />
            </div>
          </div>
        </section>

        <HowItWorks />
        <SampleRoast />
        <Features />

        <section id="about" className="scroll-mt-24 pb-20 pt-4 sm:pb-28">
          <div className="container-page">
            <div className="grid overflow-hidden rounded-[2rem] border border-navy-100 bg-white shadow-card lg:grid-cols-[1.1fr_0.9fr]">
              <div className="p-7 sm:p-10 lg:p-12">
                <p className="section-eyebrow">About Pocket Roast AI</p>
                <h2 className="mt-3 text-balance text-2xl font-extrabold sm:text-3xl">
                  Financial habits, minus the fear and the finance-bro lectures.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-navy-500 sm:text-base">
                  Pocket Roast AI started with a simple observation: students do not need another intimidating budgeting
                  tool. They need something honest, fast and funny enough to actually open again tomorrow.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-navy-500 sm:text-base">
                  So we built a companion that listens in the language you already think in, remembers what you spent,
                  and gives you a laugh plus one practical tip. It keeps the tone light while treating your data, your
                  wallet and your dignity with respect.
                </p>
                <p className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-royal-700">
                  <Heart className="h-4 w-4 text-sun-500" aria-hidden="true" />
                  Made for the North Bengal AI Hackathon 2026.
                </p>
              </div>
              <div className="relative flex flex-col justify-center gap-4 bg-navy-gradient p-7 text-white sm:p-10 lg:p-12">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-sun-300">Working tagline</p>
                <p className="font-display text-2xl font-extrabold leading-snug sm:text-3xl">
                  “Your spending habits deserve a reality check.”
                </p>
                <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                  <Link to="/signup" className="btn-primary bg-sun-400 text-navy hover:bg-sun-300">
                    Create your account
                  </Link>
                  <button type="button" onClick={handleGuest} className="btn-secondary border-white/20 bg-white/10 text-white hover:border-white/40 hover:bg-white/20">
                    {user ? 'Open the app' : 'Try as Guest'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-navy-100 bg-white/70 py-10">
        <div className="container-page flex flex-col items-center justify-between gap-6 text-center sm:flex-row sm:text-left">
          <div>
            <Logo />
            <p className="mt-2 text-xs text-navy-500">Your spending habits deserve a reality check.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-navy-500">
            <a href="#features" className="transition hover:text-navy">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-navy">
              How it works
            </a>
            <a href="#about" className="transition hover:text-navy">
              About
            </a>
            <Link to="/login" className="transition hover:text-navy">
              Login
            </Link>
            <span className="text-navy-400">© {new Date().getFullYear()} Pocket Roast AI</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
