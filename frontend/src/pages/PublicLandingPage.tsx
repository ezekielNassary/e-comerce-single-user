import { Suspense, lazy } from 'react';

const StorefrontRoot = lazy(() => import('@/storefront/StorefrontRoot'));

/** Storefront entry (home, cart, checkout, account) — IKI Group look, lazy-loaded. */
export default function PublicLandingPage() {
  return (
    <Suspense fallback={null}>
      <StorefrontRoot />
    </Suspense>
  );
}
