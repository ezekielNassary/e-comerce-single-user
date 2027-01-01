import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchAdminMe } from '@/api/auth';
import { clearToken, getToken } from '@/lib/auth';
import logoImg from '@/assets/iki_logo.png';

/**
 * Protects the admin area: without a valid bearer token the visitor is sent to
 * `/auth/admin/login` (remembering where they wanted to go).
 */
export default function RequireAdmin({ children }: { children: ReactNode }) {
  const location = useLocation();
  const token = getToken();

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

  if (!token) {
    return <Navigate to="/auth/admin/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (meQuery.isPending) {
    return (
      <div className="boot-screen" role="status" aria-live="polite">
        <div className="boot-screen__logo">
          <img src={logoImg} alt="IKI Group" className="boot-screen__logo-img" />
        </div>
        <p className="boot-screen__text">Checking your session…</p>
      </div>
    );
  }

  if (meQuery.isError) {
    return <Navigate to="/auth/admin/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <>{children}</>;
}
