import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, LogIn, Mail, TriangleAlert } from 'lucide-react';
import { fetchCustomerMe, loginCustomer } from '@/api/customerAuth';
import { setCustomerToken, getCustomerToken } from '@/lib/customerAuth';

export default function CustomerLoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/account';
  const token = getCustomerToken();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    document.title = 'Sign in — IKI Group';
  }, []);

  const meQuery = useQuery({
    queryKey: ['customer', 'me'],
    queryFn: ({ signal }) => fetchCustomerMe(signal),
    enabled: Boolean(token),
    retry: false,
  });

  useEffect(() => {
    if (meQuery.isSuccess) navigate(redirectTo, { replace: true });
  }, [meQuery.isSuccess, navigate, redirectTo]);

  const mutation = useMutation({
    mutationFn: () => loginCustomer(email.trim(), password),
    onSuccess: (data) => {
      setCustomerToken(data.token);
      queryClient.setQueryData(['customer', 'me'], { user: data.user });
      navigate(redirectTo, { replace: true });
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password || mutation.isPending) return;
    mutation.mutate();
  };

  return (
    <div className="container sf-page">
      <div className="sf-auth-card">
        <span className="sf-auth-eyebrow">IKI Group account</span>
        <h1>Welcome back</h1>
        <p className="sf-auth-sub">Sign in to check out faster and follow your orders.</p>

        {mutation.isError ? (
          <div className="alert alert--error" role="alert">
            <TriangleAlert size={17} />
            <div>
              <strong>Sign in failed</strong>
              <span>{mutation.error instanceof Error ? mutation.error.message : 'Please try again.'}</span>
            </div>
          </div>
        ) : null}

        <form className="sf-form" onSubmit={submit} noValidate>
          <label className="sf-field" htmlFor="cust-email">
            <span>Email address</span>
            <div className="sf-inputwrap">
              <Mail size={16} aria-hidden="true" />
              <input
                id="cust-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoFocus
                required
              />
            </div>
          </label>
          <label className="sf-field" htmlFor="cust-password">
            <span>Password</span>
            <div className="sf-inputwrap">
              <Lock size={16} aria-hidden="true" />
              <input
                id="cust-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your password"
                required
              />
            </div>
          </label>
          <button type="submit" className="btn btn--primary btn--lg sf-form__submit" disabled={mutation.isPending || !email.trim() || !password}>
            {mutation.isPending ? 'Signing in…' : (<><LogIn size={16} /> Sign in</>)}
          </button>
        </form>

        <p className="sf-auth-switch">
          New to IKI Group?{' '}
          <Link to={`/account/register${redirectTo !== '/account' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`}>
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
