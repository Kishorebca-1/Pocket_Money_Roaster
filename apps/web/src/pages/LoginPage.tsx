import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { friendlyAuthError, useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { authNotConfiguredMessage, supabase } from '../lib/supabase';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage(): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading, configured } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const state = location.state as { from?: string } | null;
  const confirmed = new URLSearchParams(location.search).get('confirmed') === '1';

  if (!loading && user) return <Navigate to="/chat" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    if (!EMAIL_RE.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    if (!supabase || !configured) {
      setError(authNotConfiguredMessage());
      return;
    }
    setSubmitting(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) {
        setError(friendlyAuthError(authError));
        return;
      }
      toast.success('Welcome back! Your wallet is on the record.');
      const from = state?.from && state.from.startsWith('/') ? state.from : '/chat';
      navigate(from, { replace: true });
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
      title="Welcome back"
      subtitle="Log in to sync your expenses across devices and keep your pocket money in check."
      footer={
        <>
          New here?{' '}
          <Link to="/signup" className="link">
            Create an account
          </Link>
        </>
      }
    >
      {!configured ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-sun-200 bg-sun-50 p-3.5 text-sm text-navy-700" role="status">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sun-600" aria-hidden="true" />
          <p>
            {authNotConfiguredMessage()} You can still{' '}
            <Link to="/" className="link">
              continue as a guest
            </Link>
            .
          </p>
        </div>
      ) : null}

      {confirmed ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <p>Email confirmed. Log in to open your account.</p>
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
      <div className="mb-4 flex items-center gap-3 text-xs text-navy-400"><span className="h-px flex-1 bg-navy-100" />or log in with email<span className="h-px flex-1 bg-navy-100" /></div>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className="label">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            className="input"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(error) || undefined}
            required
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="label">
              Password
            </label>
            <Link to="/forgot-password" className="mb-1.5 text-xs font-semibold text-royal-600 transition hover:text-royal-800">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="input pr-11"
              placeholder="Your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-navy-400 transition hover:bg-navy-50 hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-400"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
        <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Logging in…
            </>
          ) : (
            'Log in'
          )}
        </button>
      </form>

      <p className="mt-5 rounded-2xl border border-navy-100 bg-navy-50/60 p-3.5 text-xs leading-relaxed text-navy-500">
        Just want to look around?{' '}
        <Link to="/" className="link">
          Try Guest Mode
        </Link>{' '}
        from the home page — no account needed, and you can import your guest expenses after signing in.
      </p>
    </AuthLayout>
  );
}
