import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, LogIn, Mail, ShieldCheck, TriangleAlert,
} from 'lucide-react';
import { fetchAdminMe, loginAdmin } from '@/api/auth';
import { ApiError } from '@/api/http';
import { clearToken, getToken, setToken } from '@/lib/auth';
import logoImg from '@/assets/iki_logo.png';

interface LocationState {
  from?: string;
}

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const token = getToken();

  const state = (location.state as LocationState | null) ?? null;
  const redirectTo = state?.from && state.from.startsWith('/admin') ? state.from : '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    document.title = 'Admin sign in — IKI Group';
  }, []);

  // A token that is still valid? Skip the form and go straight to the admin area.
  const meQuery = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: ({ signal }) => fetchAdminMe(signal),
    enabled: Boolean(token),
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (meQuery.isError) clearToken();
  }, [meQuery.isError]);

  useEffect(() => {
    if (meQuery.isSuccess) navigate(redirectTo, { replace: true });
  }, [meQuery.isSuccess, navigate, redirectTo]);

  const loginMutation = useMutation({
    mutationFn: ({ loginEmail, loginPassword }: { loginEmail: string; loginPassword: string }) =>
      loginAdmin(loginEmail, loginPassword),
    onSuccess: (data) => {
      setToken(data.token);
      queryClient.setQueryData(['admin', 'me'], { user: data.user });
      navigate(redirectTo, { replace: true });
    },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const loginEmail = email.trim();
    if (!loginEmail || !password || loginMutation.isPending) return;
    loginMutation.mutate({ loginEmail, loginPassword: password });
  };

  const errorMessage =
    loginMutation.error instanceof ApiError || loginMutation.error instanceof Error
      ? loginMutation.error.message
      : 'Unable to sign in, please try again.';

  return (
    <div className="auth-page">
      <aside className="auth-art">
        <Link to="/" className="auth-brand">
          <img src={logoImg} alt="IKI Group" className="auth-brand__logo" />
          <span>
            <strong>IKI Group</strong>
            <small>store admin</small>
          </span>
        </Link>

        <div className="auth-art__body">
          <span className="auth-art__eyebrow">IKI Group · Admin access</span>
          <h1>Everything in your store, behind one secure door.</h1>
          <p>
            Products, categories, orders and settings — managed from a single dashboard
            that only you can open.
          </p>
          <ul className="auth-art__list">
            <li><CheckCircle2 size={18} /> Hashed passwords, signed session tokens</li>
            <li><CheckCircle2 size={18} /> Protected API routes for every admin action</li>
            <li><CheckCircle2 size={18} /> Public storefront shows published products only</li>
          </ul>
        </div>

        <span className="auth-art__foot">
          <ShieldCheck size={15} /> v0.1.0 · protected admin area
        </span>
      </aside>

      <section className="auth-panel">
        <div className="auth-panel__top">
          <Link to="/" className="auth-mobile-brand">
            <img src={logoImg} alt="IKI Group" className="auth-mobile-brand__logo" />
            <strong>IKI Group</strong>
          </Link>
        </div>

        <div className="auth-card">
          <div className="auth-card__head">
            <span className="auth-card__badge"><Lock size={13} /> Admin only</span>
            <h2>Admin sign in</h2>
            <p>Enter your admin credentials to open the dashboard.</p>
          </div>

          {loginMutation.isError ? (
            <div className="alert alert--error" role="alert">
              <TriangleAlert size={18} />
              <div>
                <strong>Sign in failed</strong>
                <span>{errorMessage}</span>
              </div>
            </div>
          ) : null}

          <form className="auth-form" onSubmit={onSubmit} noValidate>
            <label className="form-field" htmlFor="admin-email">
              <span>Email address</span>
              <div className="input-wrap">
                <Mail size={16} aria-hidden="true" />
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="admin@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoFocus
                  required
                />
              </div>
            </label>

            <label className="form-field" htmlFor="admin-password">
              <span>Password</span>
              <div className="input-wrap">
                <Lock size={16} aria-hidden="true" />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="btn btn--primary btn--block auth-submit"
              disabled={loginMutation.isPending || !email.trim() || !password}
            >
              {loginMutation.isPending ? (
                'Signing in…'
              ) : (
                <>
                  <LogIn size={16} /> Sign in to dashboard
                </>
              )}
            </button>
          </form>

          <div className="auth-card__foot">
            <Link to="/" className="text-link">
              <ArrowLeft size={14} /> Back to store
            </Link>
            <span className="auth-card__hint">Single admin · session lasts 12 hours</span>
          </div>
        </div>
      </section>
    </div>
  );
}
