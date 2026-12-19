import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PiggyMark } from '../components/ui/Logo';

export default function NotFoundPage(): JSX.Element {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
      <PiggyMark className="h-16 w-16 animate-float" />
      <p className="mt-6 section-eyebrow">404 — Lost in the wallet</p>
      <h1 className="mt-2 text-balance font-display text-3xl font-extrabold text-navy sm:text-4xl">This page spent its way out of existence.</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-navy-500">
        The link may be broken, or the page may have moved. Your pocket money is still safe — let us get you back.
      </p>
      <Link to="/" className="btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to home
      </Link>
    </div>
  );
}
