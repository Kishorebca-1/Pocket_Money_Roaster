import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { friendlyAuthError, useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { authNotConfiguredMessage, supabase } from '../lib/supabase';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupPage(): JSX.Element {
  const navigate = useNavigate();
  const { user, loading, configured } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  if (!loading && user) return <Navigate to="/chat" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    if (!EMAIL_RE.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!supabase || !configured) {
      setError(authNotConfiguredMessage());
      return;
    }
    setSubmitting(true);
    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/login?confirmed=1` },
      });
      if (authError) {
        setError(friendlyAuthError(authError));
        return;
      }
      if (data.session) {
        toast.success('Account created. Welcome to Pocket Roast AI!');
        navigate('/chat', { replace: true });
        return;
      }
      setAwaitingConfirmation(true);
    } catch (unknownError) {
      setError(friendlyAuthError(unknownError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn(): Promise<void> {
    setError(null);
    if (!supabase || !configured) { setError(authNotConfiguredMessage()); return; }
    setSubmitting(true);
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/chat`, queryParams: { access_type: 'offline', prompt: 'consent' } },
      });
      if (authError) setError(friendlyAuthError(authError));
    } catch (unknownError) { setError(friendlyAuthError(unknownError)); }
    finally { setSubmitting(false); }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Sync your expenses, keep your allowance in one place and never lose a roast to a cleared browser."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="link">
            Log in
          </Link>
        </>
      }
    >
      {awaitingConfirmation ? (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center" role="status">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-emerald-900">Check your inbox</h2>
          <p className="mt-2 text-sm leading-relaxed text-emerald-800">
            We sent a confirmation link to <span className="font-semibold">{email.trim()}</span>. Open it, then come back
            and log in.
          </p>
          <Link to="/login" className="btn-primary mt-5">
            Go to login
          </Link>
        </div>
      ) : (
        <>
          {!configured ? (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-sun-200 bg-sun-50 p-3.5 text-sm text-navy-700" role="status">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sun-600" aria-hidden="true" />
              <p>
                {authNotConfiguredMessage()} You can still{' '}
                <Link to="/" className="link">
                  try Guest Mode
                </Link>
                .
              </p>
            </div>
          ) : null}

          {error ? (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <p>{error}</p>
            </div>
          ) : null}

          <button type="button" className="btn-secondary mb-4 w-full py-3" onClick={() => void handleGoogleSignIn()} disabled={submitting}>
            Continue with Google
          </button>
          <div className="mb-4 flex items-center gap-3 text-xs text-navy-400"><span className="h-px flex-1 bg-navy-100" />or sign up with email<span className="h-px flex-1 bg-navy-100" /></div>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="signup-email" className="label">
                Email
              </label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="signup-password" className="label">
                Password
              </label>
              <input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                className="input"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
              />
            </div>
            <div>
              <label htmlFor="signup-confirm" className="label">
                Confirm password
              </label>
              <input
                id="signup-confirm"
                type="password"
                autoComplete="new-password"
                className="input"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                minLength={8}
              />
              {confirmPassword.length > 0 && password === confirmPassword ? (
                <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Passwords match
                </p>
              ) : null}
            </div>
            <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating account…
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <p className="mt-5 rounded-2xl border border-navy-100 bg-navy-50/60 p-3.5 text-xs leading-relaxed text-navy-500">
            Played around in Guest Mode already? After you log in, we will offer to import the expenses stored on this
            browser into your new account.
          </p>
        </>
      )}
    </AuthLayout>
  );
}
