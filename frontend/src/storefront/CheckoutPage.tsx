import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CircleAlert, Lock, Package, ShieldCheck, Truck } from 'lucide-react';
import { fetchCustomerMe } from '@/api/customerAuth';
import { placeOrder } from '@/api/orders';
import { clearCustomerToken, getCustomerToken } from '@/lib/customerAuth';
import type { PaymentMethod } from '@/types';
import { useCart } from './cart';
import { formatMoney } from './format';

const FREE_THRESHOLD = 500000;

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; hint: string }[] = [
  { value: 'cod', label: 'Cash on delivery', hint: 'Pay the rider when your order arrives' },
  { value: 'mpesa', label: 'M-Pesa', hint: 'We send a payment prompt before dispatch' },
  { value: 'airtel', label: 'Airtel Money', hint: 'We send a payment prompt before dispatch' },
  { value: 'tigo', label: 'Tigo Pesa', hint: 'We send a payment prompt before dispatch' },
  { value: 'card', label: 'Card / bank transfer', hint: 'Our team shares payment details before dispatch' },
];

export default function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { items, count, subtotal, clear } = useCart();
  const token = getCustomerToken();

  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', city: '', notes: '' });
  const [delivery, setDelivery] = useState<'standard' | 'express'>('standard');
  const [payment, setPayment] = useState<PaymentMethod>('cod');

  useEffect(() => {
    document.title = 'Checkout — IKI Group';
  }, []);

  const meQuery = useQuery({
    queryKey: ['customer', 'me'],
    queryFn: ({ signal }) => fetchCustomerMe(signal),
    enabled: Boolean(token),
    retry: false,
  });
  const customer = meQuery.data?.user ?? null;

  useEffect(() => {
    if (meQuery.isError) clearCustomerToken();
  }, [meQuery.isError]);

  useEffect(() => {
    if (!customer) return;
    setForm((previous) => ({
      ...previous,
      name: previous.name || customer.name,
      phone: previous.phone || customer.phone || '',
      email: previous.email || customer.email,
    }));
  }, [customer]);

  const update = (patch: Partial<typeof form>) => setForm((previous) => ({ ...previous, ...patch }));

  const shippingFee = delivery === 'express' ? 40000 : subtotal >= FREE_THRESHOLD ? 0 : 15000;
  const total = subtotal + shippingFee;

  const mutation = useMutation({
    mutationFn: () => placeOrder({
      items: items.map((item) => ({ product_id: item.productId, quantity: item.quantity })),
      delivery_method: delivery,
      payment_method: payment,
      shipping: {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        address: form.address.trim(),
        city: form.city.trim(),
        notes: form.notes.trim() || null,
      },
    }),
    onSuccess: ({ data }) => {
      clear();
      queryClient.invalidateQueries({ queryKey: ['storefront'] });
      queryClient.invalidateQueries({ queryKey: ['customer'] });
      navigate(`/account/orders/${data.id}?placed=1`, { replace: true });
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mutation.isPending) return;
    mutation.mutate();
  };

  if (!token) {
    const redirect = encodeURIComponent('/checkout');
    return (
      <div className="container sf-page">
        <div className="sf-empty-card">
          <span className="sf-empty-card__icon"><Lock size={28} /></span>
          <h2>Sign in to check out</h2>
          <p>Create your IKI Group account or sign in to place this order and track its delivery.</p>
          <div className="sf-empty-card__actions">
            <Link to={`/account/login?redirect=${redirect}`} className="btn btn--primary btn--lg">Sign in</Link>
            <Link to={`/account/register?redirect=${redirect}`} className="btn btn--ghost btn--lg">Create account</Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container sf-page">
        <div className="sf-empty-card">
          <span className="sf-empty-card__icon"><Package size={28} /></span>
          <h2>Nothing to check out</h2>
          <p>Your cart is empty — add a product first.</p>
          <Link to="/" className="btn btn--primary btn--lg">Browse products <ArrowRight size={16} /></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container sf-page">
      <div className="sf-pagehead">
        <h1>Checkout</h1>
        <span>{count} {count === 1 ? 'item' : 'items'} · signed in as {customer?.email ?? '…'}</span>
      </div>

      <form className="sf-checkout-layout" onSubmit={submit} noValidate>
        <div className="sf-checkout-main">
          {mutation.isError ? (
            <div className="alert alert--error" role="alert">
              <CircleAlert size={18} />
              <div>
                <strong>We could not place your order</strong>
                <span>{mutation.error instanceof Error ? mutation.error.message : 'Please try again.'}</span>
              </div>
            </div>
          ) : null}

          <section className="sf-card">
            <h2><Truck size={18} /> Delivery details</h2>
            <div className="sf-form__row">
              <label className="sf-field" htmlFor="ship-name">
                <span>Full name <em>*</em></span>
                <input id="ship-name" className="sf-input" value={form.name} onChange={(event) => update({ name: event.target.value })} autoComplete="name" required />
              </label>
              <label className="sf-field" htmlFor="ship-phone">
                <span>Phone number <em>*</em></span>
                <input id="ship-phone" className="sf-input" type="tel" value={form.phone} onChange={(event) => update({ phone: event.target.value })} placeholder="0712 345 678" autoComplete="tel" required />
              </label>
            </div>
            <label className="sf-field" htmlFor="ship-email">
              <span>Email <small>optional — order updates</small></span>
              <input id="ship-email" className="sf-input" type="email" value={form.email} onChange={(event) => update({ email: event.target.value })} autoComplete="email" />
            </label>
            <label className="sf-field" htmlFor="ship-address">
              <span>Delivery address <em>*</em></span>
              <input id="ship-address" className="sf-input" value={form.address} onChange={(event) => update({ address: event.target.value })} placeholder="Street, house / plot number, area" autoComplete="street-address" required />
            </label>
            <div className="sf-form__row">
              <label className="sf-field" htmlFor="ship-city">
                <span>City / town <em>*</em></span>
                <input id="ship-city" className="sf-input" value={form.city} onChange={(event) => update({ city: event.target.value })} placeholder="e.g. Dar es Salaam" autoComplete="address-level2" required />
              </label>
              <label className="sf-field" htmlFor="ship-notes">
                <span>Delivery notes <small>optional</small></span>
                <input id="ship-notes" className="sf-input" value={form.notes} onChange={(event) => update({ notes: event.target.value })} placeholder="e.g. call on arrival" maxLength={500} />
              </label>
            </div>
          </section>

          <section className="sf-card">
            <h2><Truck size={18} /> Delivery method</h2>
            <div className="sf-choice-grid">
              <label className={`sf-choice ${delivery === 'standard' ? 'is-selected' : ''}`}>
                <input type="radio" name="delivery" value="standard" checked={delivery === 'standard'} onChange={() => setDelivery('standard')} />
                <span className="sf-choice__body">
                  <strong>Standard delivery</strong>
                  <small>{subtotal >= FREE_THRESHOLD ? 'Free on this order' : `${formatMoney(15000)} · free over ${formatMoney(FREE_THRESHOLD)}`}</small>
                </span>
                <span className="sf-choice__price">{subtotal >= FREE_THRESHOLD ? 'FREE' : formatMoney(15000)}</span>
              </label>
              <label className={`sf-choice ${delivery === 'express' ? 'is-selected' : ''}`}>
                <input type="radio" name="delivery" value="express" checked={delivery === 'express'} onChange={() => setDelivery('express')} />
                <span className="sf-choice__body">
                  <strong>Express delivery</strong>
                  <small>Priority dispatch, usually within 24 hours</small>
                </span>
                <span className="sf-choice__price">{formatMoney(40000)}</span>
              </label>
            </div>
          </section>

          <section className="sf-card">
            <h2><ShieldCheck size={18} /> Payment method</h2>
            <div className="sf-choice-grid sf-choice-grid--pay">
              {PAYMENT_OPTIONS.map((option) => (
                <label key={option.value} className={`sf-choice ${payment === option.value ? 'is-selected' : ''}`}>
                  <input type="radio" name="payment" value={option.value} checked={payment === option.value} onChange={() => setPayment(option.value)} />
                  <span className="sf-choice__body">
                    <strong>{option.label}</strong>
                    <small>{option.hint}</small>
                  </span>
                </label>
              ))}
            </div>
            <p className="sf-card__note">Online payment prompts are sent by our team — no card details are collected on this site yet.</p>
          </section>
        </div>

        <aside className="sf-summary">
          <h2>Order summary</h2>
          <ul className="sf-summary__items">
            {items.map((item) => (
              <li key={item.productId}>
                <span className="sf-summary__item-name">{item.name} <small>× {item.quantity}</small></span>
                <strong>{formatMoney(item.price * item.quantity)}</strong>
              </li>
            ))}
          </ul>
          <dl>
            <div><dt>Subtotal</dt><dd>{formatMoney(subtotal)}</dd></div>
            <div><dt>Delivery ({delivery === 'express' ? 'express' : 'standard'})</dt><dd>{shippingFee === 0 ? 'FREE' : formatMoney(shippingFee)}</dd></div>
          </dl>
          <div className="sf-summary__total">
            <span>Total</span>
            <strong>{formatMoney(total)}</strong>
          </div>
          <button type="submit" className="btn btn--primary btn--lg sf-summary__cta" disabled={mutation.isPending}>
            {mutation.isPending ? 'Placing order…' : (<>Place order <ArrowRight size={16} /></>)}
          </button>
          <p className="sf-summary__hint">By placing the order you agree to be contacted about delivery and payment.</p>
          <Link to="/cart" className="sf-summary__back">← Back to cart</Link>
        </aside>
      </form>
    </div>
  );
}
