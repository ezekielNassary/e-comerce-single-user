import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock, Mail, Phone, TriangleAlert, User, UserPlus } from 'lucide-react';
import { registerCustomer } from '@/api/customerAuth';
import { setCustomerToken } from '@/lib/customerAuth';

export default function CustomerRegisterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/account';

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Create account — IKI Group';
  }, []);

  const update = (patch: Partial<typeof form>) => setForm((previous) => ({ ...previous, ...patch }));

  const mutation = useMutation({
    mutationFn: () => registerCustomer({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      password: form.password,
    }),
    onSuccess: (data) => {
      setCustomerToken(data.token);
      queryClient.setQueryData(['customer', 'me'], { user: data.user });
      navigate(redirectTo, { replace: true });
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mutation.isPending) return;
    if (form.name.trim().length < 2) {
      setLocalError('Please enter your full name.');
      return;
    }
    if (form.password.length < 8) {
      setLocalError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirm) {
      setLocalError('The two passwords do not match.');
      return;
    }
    setLocalError(null);
    mutation.mutate();
  };

  const errorMessage = localError
    ?? (mutation.isError ? (mutation.error instanceof Error ? mutation.error.message : 'Please try again.') : null);

  return (
    <div className="container sf-page">
      <div className="sf-auth-card">
        <span className="sf-auth-eyebrow">IKI Group account</span>
        <h1>Create your account</h1>
        <p className="sf-auth-sub">Save your details, check out in seconds and track every order.</p>

        {errorMessage ? (
          <div className="alert alert--error" role="alert">
            <TriangleAlert size={17} />
            <div>
              <strong>Could not create the account</strong>
              <span>{errorMessage}</span>
            </div>
          </div>
        ) : null}

        <form className="sf-form" onSubmit={submit} noValidate>
          <label className="sf-field" htmlFor="reg-name">
            <span>Full name <em>*</em></span>
            <div className="sf-inputwrap">
              <User size={16} aria-hidden="true" />
              <input id="reg-name" value={form.name} onChange={(event) => update({ name: event.target.value })} placeholder="e.g. Asha Juma" autoComplete="name" autoFocus required />
            </div>
          </label>
          <label className="sf-field" htmlFor="reg-email">
            <span>Email address <em>*</em></span>
            <div className="sf-inputwrap">
              <Mail size={16} aria-hidden="true" />
              <input id="reg-email" type="email" value={form.email} onChange={(event) => update({ email: event.target.value })} placeholder="you@example.com" autoComplete="email" required />
            </div>
          </label>
          <label className="sf-field" htmlFor="reg-phone">
            <span>Phone number <small>optional — used for delivery updates</small></span>
            <div className="sf-inputwrap">
              <Phone size={16} aria-hidden="true" />
              <input id="reg-phone" type="tel" value={form.phone} onChange={(event) => update({ phone: event.target.value })} placeholder="0712 345 678" autoComplete="tel" />
            </div>
          </label>
          <div className="sf-form__row">
            <label className="sf-field" htmlFor="reg-password">
              <span>Password <em>*</em></span>
              <div className="sf-inputwrap">
                <Lock size={16} aria-hidden="true" />
                <input id="reg-password" type="password" value={form.password} onChange={(event) => update({ password: event.target.value })} placeholder="At least 8 characters" autoComplete="new-password" required />
              </div>
            </label>
            <label className="sf-field" htmlFor="reg-confirm">
              <span>Confirm password <em>*</em></span>
              <div className="sf-inputwrap">
                <Lock size={16} aria-hidden="true" />
                <input id="reg-confirm" type="password" value={form.confirm} onChange={(event) => update({ confirm: event.target.value })} placeholder="Repeat password" autoComplete="new-password" required />
              </div>
            </label>
          </div>
          <button type="submit" className="btn btn--primary btn--lg sf-form__submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating account…' : (<><UserPlus size={16} /> Create account</>)}
          </button>
        </form>

        <p className="sf-auth-switch">
          Already have an account?{' '}
          <Link to={`/account/login${redirectTo !== '/account' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
