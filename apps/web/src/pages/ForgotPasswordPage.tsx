import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Loader2, MailCheck } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useAuth } from '../contexts/AuthContext';
import { authNotConfiguredMessage, supabase } from '../lib/supabase';

export default function ForgotPasswordPage(): JSX.Element {
  const { configured } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!supabase || !configured) {
      setError(authNotConfiguredMessage());
      return;
    }
    setSubmitting(true);
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (authError) {
        const message = authError.message.toLowerCase();
        setError(
          message.includes('rate limit') || message.includes('too many')
            ? 'Too many reset emails requested. Please wait a minute and try again.'
            : 'We could not send the reset email right now. Please try again shortly.',
        );
        return;
      }
      setSent(true);
    } catch {
      setError('We could not send the reset email. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter the email linked to your Pocket Roast AI account and we will send you a secure reset link."
      footer={
        <>
          Remembered it?{' '}
          <Link to="/login" className="link">
            Back to login
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center" role="status">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-emerald-900">Check your email</h2>
          <p className="mt-2 text-sm leading-relaxed text-emerald-800">
            If an account exists for <span className="font-semibold">{email.trim()}</span>, a password reset link is on
            its way. The link opens the reset page on this site.
          </p>
          <Link to="/login" className="btn-secondary mt-5">
            Back to login
          </Link>
        </div>
      ) : (
        <>
          {error ? (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <p>{error}</p>
            </div>
          ) : null}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="label">
                Email
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Sending link…
                </>
              ) : (
                'Send reset link'
              )}
            </button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
