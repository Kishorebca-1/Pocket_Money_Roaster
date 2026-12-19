import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { friendlyAuthError, useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { authNotConfiguredMessage, supabase } from '../lib/supabase';

type Status = 'checking' | 'ready' | 'invalid';

export default function ResetPasswordPage(): JSX.Element {
  const navigate = useNavigate();
  const toast = useToast();
  const { configured } = useAuth();
  const [status, setStatus] = useState<Status>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!supabase || !configured) {
      setStatus('invalid');
      return;
    }
    const client = supabase;
    let cancelled = false;
    const search = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));

    if (search.get('error') || hash.get('error')) {
      setStatus('invalid');
      return;
    }

    const { data: subscription } = client.auth.onAuthStateChange((event, session) => {
      if (!cancelled && (event === 'PASSWORD_RECOVERY' || session)) setStatus('ready');
    });

    async function resolveSession(): Promise<void> {
      try {
        const code = search.get('code');
        if (code) {
          const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
          if (!cancelled) setStatus(exchangeError ? 'invalid' : 'ready');
          return;
        }
        const { data } = await client.auth.getSession();
        if (cancelled) return;
        if (data.session) {
          setStatus('ready');
          return;
        }
        if (hash.get('access_token')) {
          // detectSessionInUrl may still be processing the recovery hash; give it a moment.
          window.setTimeout(() => {
            void client.auth.getSession().then(({ data: later }) => {
              if (!cancelled) setStatus(later.session ? 'ready' : 'invalid');
            });
          }, 1500);
          return;
        }
        setStatus('invalid');
      } catch {
        if (!cancelled) setStatus('invalid');
      }
    }
    void resolveSession();

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [configured]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!supabase) {
      setError(authNotConfiguredMessage());
      return;
    }
    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(friendlyAuthError(updateError));
        return;
      }
      toast.success('Password updated. You are signed in.');
      navigate('/chat', { replace: true });
    } catch (unknownError) {
      setError(friendlyAuthError(unknownError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Pick something at least 8 characters long that your wallet — and nobody else — can remember."
      footer={
        <>
          Need a new link?{' '}
          <Link to="/forgot-password" className="link">
            Request another reset email
          </Link>
        </>
      }
    >
      {!configured ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-sun-200 bg-sun-50 p-3.5 text-sm text-navy-700" role="status">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sun-600" aria-hidden="true" />
          <p>{authNotConfiguredMessage()}</p>
        </div>
      ) : status === 'checking' ? (
        <div className="flex items-center gap-3 rounded-2xl border border-navy-100 bg-white p-5 text-sm text-navy-600" role="status">
          <Loader2 className="h-4 w-4 animate-spin text-royal-600" aria-hidden="true" />
          Verifying your reset link…
        </div>
      ) : status === 'invalid' ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center" role="alert">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-red-100 text-red-700">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-red-900">Reset link unavailable</h2>
          <p className="mt-2 text-sm leading-relaxed text-red-800">
            This password reset link is invalid or has expired. Request a fresh one and try again.
          </p>
          <Link to="/forgot-password" className="btn-primary mt-5">
            Request new link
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
              <label htmlFor="reset-password" className="label">
                New password
              </label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                className="input"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                required
              />
            </div>
            <div>
              <label htmlFor="reset-confirm" className="label">
                Confirm new password
              </label>
              <input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                className="input"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                required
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
                  Updating password…
                </>
              ) : (
                'Update password'
              )}
            </button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
