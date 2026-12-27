import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { GUEST_MODE_KEY } from '@pocket-roast/shared';
import { AuthProvider, friendlyAuthError } from '../contexts/AuthContext';
import { ToastProvider } from '../contexts/ToastContext';
import { RequireAppAccess } from '../components/layout/RequireAppAccess';
import LoginPage from '../pages/LoginPage';
import SignupPage from '../pages/SignupPage';

function renderProtected() {
  return render(
    <MemoryRouter initialEntries={['/chat']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<div>Login screen</div>} />
          <Route
            path="/chat"
            element={
              <RequireAppAccess>
                <div>Chat screen</div>
              </RequireAppAccess>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('app access guard', () => {
  it('redirects visitors without a session or guest flag to login', async () => {
    renderProtected();
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(screen.queryByText('Chat screen')).not.toBeInTheDocument();
  });

  it('allows guest mode without any account', async () => {
    window.localStorage.setItem(GUEST_MODE_KEY, '1');
    renderProtected();
    expect(await screen.findByText('Chat screen')).toBeInTheDocument();
    expect(screen.queryByText('Login screen')).not.toBeInTheDocument();
  });
});

describe('friendly auth errors', () => {
  it('explains the email confirmation rate limit separately from request throttling', () => {
    expect(
      friendlyAuthError({ message: 'email rate limit exceeded', code: 'over_email_send_rate_limit' }),
    ).toBe('Too many confirmation emails requested. Check your inbox, or wait up to an hour before trying again.');
    expect(friendlyAuthError({ message: 'email rate limit exceeded' })).toContain('confirmation emails');
    expect(friendlyAuthError(new Error('Too many requests'))).toBe(
      'Too many attempts. Please wait a minute and try again.',
    );
  });
});

describe('auth form validation (no Neon Auth credentials required)', () => {
  it('validates login fields before calling the auth service', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <LoginPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a valid email address.');

    await user.type(screen.getByLabelText('Email'), 'student@example.com');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your password.');

    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/sign-in is not configured yet/i);
  });

  it('validates signup email, password length and confirmation', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <SignupPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Email'), 'student@example.com');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.type(screen.getByLabelText('Confirm password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Password must be at least 8 characters long.');

    await user.clear(screen.getByLabelText('Password'));
    await user.clear(screen.getByLabelText('Confirm password'));
    await user.type(screen.getByLabelText('Password'), 'longenough1');
    await user.type(screen.getByLabelText('Confirm password'), 'longenough2');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.');
  });
});
