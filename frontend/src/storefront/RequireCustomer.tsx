import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchCustomerMe } from '@/api/customerAuth';
import { clearCustomerToken, getCustomerToken } from '@/lib/customerAuth';

/** Storefront guard: visitors without a customer session go to /account/login?redirect=… */
export default function RequireCustomer({ children }: { children: ReactNode }) {
  const location = useLocation();
  const token = getCustomerToken();

  const meQuery = useQuery({
    queryKey: ['customer', 'me'],
    queryFn: ({ signal }) => fetchCustomerMe(signal),
    enabled: Boolean(token),
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (meQuery.isError) clearCustomerToken();
  }, [meQuery.isError]);

  const redirect = encodeURIComponent(location.pathname + location.search);

  if (!token) return <Navigate to={`/account/login?redirect=${redirect}`} replace />;
  if (meQuery.isPending) {
    return (
      <div className="container sf-page">
        <div className="sf-state">Checking your account…</div>
      </div>
    );
  }
  if (meQuery.isError) return <Navigate to={`/account/login?redirect=${redirect}`} replace />;
  return <>{children}</>;
}
