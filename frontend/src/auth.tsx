import { useState, type FormEvent } from 'react';
import { Link, Navigate, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, ApiError, errorToast } from './api';
import { Button } from './components/ui/button';
import { SEO } from './seo';
export function AdminGuard() {
  const query = useQuery({
    queryKey: ['session'],
    queryFn: () => api<{ user: { id: string; name: string; email: string } }>('/auth/me'),
    retry: false,
    staleTime: 30000,
  });
  if (query.isPending) return <p role="status">Checking your session…</p>;
  if (query.error)
    return query.error instanceof ApiError && query.error.status === 401 ? (
      <Navigate to="/admin/login" replace />
    ) : (
      <p role="alert">{query.error.message}</p>
    );
  return <Outlet />;
}
export function AuthPage({ mode = 'login' }: { mode?: 'login' | 'forgot' | 'reset' }) {
  const [params] = useSearchParams();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const client = useQueryClient();
  const title =
    mode === 'login'
      ? 'Welcome back.'
      : mode === 'forgot'
        ? 'Recover your account.'
        : 'Choose a new password.';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      if (mode === 'login') {
        await api('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
        });
        await client.invalidateQueries({ queryKey: ['session'] });
        navigate('/admin/dashboard', { replace: true });
      } else {
        const result = await api<{ message: string }>(
          mode === 'forgot' ? '/auth/forgot-password' : '/auth/reset-password',
          {
            method: 'POST',
            body: JSON.stringify(
              mode === 'forgot'
                ? { email: form.get('email') }
                : { password: form.get('password'), token: params.get('token') },
            ),
          },
        );
        toast.success(result.message);
        if (mode === 'reset') navigate('/admin/login');
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to continue');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-shell">
      <SEO title="Administrator" />
      <Link className="brand" to="/">
        TheRushCode<span> / admin</span>
      </Link>
      <form className="glass auth-form" onSubmit={submit}>
        <p className="eyebrow">Private workspace</p>
        <h1>{title}</h1>
        {mode !== 'reset' && (
          <label>
            Email address
            <input name="email" type="email" autoComplete="username" required maxLength={254} />
          </label>
        )}
        {mode !== 'forgot' && (
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={mode === 'reset' ? 12 : 1}
              maxLength={128}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
            {mode === 'reset' && (
              <span className="muted">
                Use 12–128 characters with lowercase, uppercase and a number.
              </span>
            )}
          </label>
        )}
        <p role="alert" className="field-error">
          {error}
        </p>
        <Button variant="primary" disabled={busy}>
          {busy
            ? 'Please wait…'
            : mode === 'login'
              ? 'Sign in'
              : mode === 'forgot'
                ? 'Send recovery link'
                : 'Reset password'}
        </Button>
        <Link to={mode === 'login' ? '/admin/forgot-password' : '/admin/login'}>
          {mode === 'login' ? 'Forgot your password?' : 'Back to sign in'}
        </Link>
      </form>
    </main>
  );
}
export function PasswordChange() {
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const client = useQueryClient();
  return (
    <form
      className="glass form-panel"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        try {
          const result = await api<{ message: string }>('/auth/change-password', {
            method: 'POST',
            body: JSON.stringify({
              currentPassword: form.get('currentPassword'),
              password: form.get('password'),
            }),
          });
          client.clear();
          toast.success(result.message);
          navigate('/admin/login');
        } catch (error) {
          errorToast(error);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Change password</h2>
      <label>
        Current password
        <input
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
        />
      </label>
      <label>
        New password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={128}
        />
        <span className="muted">
          12–128 characters, including lowercase, uppercase and a number.
        </span>
      </label>
      <Button disabled={busy} variant="primary">
        Update password
      </Button>
    </form>
  );
}
