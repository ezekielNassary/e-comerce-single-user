import { useNavigate } from 'react-router-dom';

/** Navigation helpers that keep storefront filters in the URL (`/?category=…#products`). */
export function useStorefrontNav() {
  const navigate = useNavigate();

  const go = (params: { category?: string | null; onSale?: boolean; search?: string; hash?: string }) => {
    const search = new URLSearchParams();
    if (params.category) search.set('category', params.category);
    if (params.onSale) search.set('on_sale', '1');
    if (params.search) search.set('search', params.search);
    const qs = search.toString();
    navigate({
      pathname: '/',
      search: qs ? `?${qs}` : '',
      hash: params.hash ?? '#products',
    });
  };

  return {
    goCategory: (slug: string | null) => go({ category: slug }),
    goOnSale: () => go({ onSale: true }),
    goSearch: (term: string, categorySlug?: string | null) => go({ search: term, category: categorySlug }),
    goAll: () => go({}),
    goHome: () => navigate('/'),
  };
}
