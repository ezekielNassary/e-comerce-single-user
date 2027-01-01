import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchStorefrontCategories } from '@/api/storefront';
import { fetchCustomerMe } from '@/api/customerAuth';
import { clearCustomerToken, getCustomerToken } from '@/lib/customerAuth';
import StorefrontHeader from './StorefrontHeader';
import StorefrontFooter from './StorefrontFooter';
import { useCart } from './cart';

/** Storefront chrome (IKI topbar/header/footer) around every public page. */
export default function StorefrontLayout() {
  const { pathname } = useLocation();
  const { message } = useCart();

  const categoriesQuery = useQuery({
    queryKey: ['storefront', 'categories'],
    queryFn: ({ signal }) => fetchStorefrontCategories(signal),
    staleTime: 60_000,
  });
  const categories = categoriesQuery.data?.data ?? [];

  const token = getCustomerToken();
  const customerQuery = useQuery({
    queryKey: ['customer', 'me'],
    queryFn: ({ signal }) => fetchCustomerMe(signal),
    enabled: Boolean(token),
    retry: false,
    staleTime: 60_000,
  });
  const customer = customerQuery.data?.user ?? null;

  useEffect(() => {
    if (customerQuery.isError) clearCustomerToken();
  }, [customerQuery.isError]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="sf-app">
      <StorefrontHeader categories={categories} customer={customer} />
      <main className="app__main">
        <Outlet />
      </main>
      <StorefrontFooter categories={categories} />
      {message ? <div className="sf-toast" role="status">{message}</div> : null}
    </div>
  );
}
