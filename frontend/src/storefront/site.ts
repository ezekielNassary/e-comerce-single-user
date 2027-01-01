import type { StorefrontCategory } from '@/types';

/** Static IKI Group brand content for the storefront landing (mirrors the IKI storefront home). */

export const SITE = {
  name: 'IKI Group',
  tagline: 'House of Quality',
  phone: '+255 678 419 300',
  phoneAlt: '+255 753 575 083',
  email: 'info@iki.co.tz',
  whatsapp: '255678419300',
  instagram: 'ikigrouptz',
  address: 'Uhuru/Ndanda Road, Near Akiba Bank, Dar es Salaam, Tanzania',
  currency: 'TZS',
  currencySymbol: 'Sh',
  freeShippingNote: 'Free delivery on orders over Sh 500,000',
};

export interface HeroSlide {
  id: number;
  eyebrow: string;
  title: string;
  subtitle: string;
  pricePrefix: string;
  price: string;
  cta: string;
  image: string;
  category: string | null;
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 1,
    eyebrow: 'IKI GROUP · HOUSE OF QUALITY',
    title: 'DELIVERING EXCELLENCE',
    subtitle: 'HOME APPLIANCES · KITCHEN · ELECTRONICS · FURNITURE',
    pricePrefix: 'SHOP FROM',
    price: '12,000',
    cta: 'Shop All Departments',
    image: '/storefront/banners/iki-delivering-excellence.jpg',
    category: null,
  },
  {
    id: 2,
    eyebrow: 'KITCHEN ESSENTIALS',
    title: 'COOKERS & OVENS',
    subtitle: 'STANDING, BUILT-IN AND TABLE-TOP COOKERS FROM TOP BRANDS',
    pricePrefix: 'FROM',
    price: '75,000',
    cta: 'Shop Kitchen & Dining',
    image: '/storefront/products/6482.jpg',
    category: 'kitchen-dining',
  },
  {
    id: 3,
    eyebrow: 'HOME ENTERTAINMENT',
    title: 'TELEVISIONS',
    subtitle: 'SMART TVs AND HOME THEATERS FROM HISENSE, SAMSUNG AND LG',
    pricePrefix: 'FROM',
    price: '280,000',
    cta: 'Shop TV, Audio & Sound',
    image: '/storefront/products/5545.jpg',
    category: 'tv-audio',
  },
];

export interface Promo {
  id: number;
  image: string;
  lines: string[];
  strongLine: number;
  extra?: string;
  action: string;
  category: string | null;
  onSale?: boolean;
}

export const PROMOS: Promo[] = [
  {
    id: 1,
    image: '/storefront/products/6470.jpg',
    lines: ['CATCH BIG', 'DEALS', 'ON HOME APPLIANCES'],
    strongLine: 1,
    action: 'Shop now',
    category: 'home-appliances',
  },
  {
    id: 2,
    image: '/storefront/products/6482.jpg',
    lines: ['COOKERS,', 'FRIDGES', 'AND MORE'],
    strongLine: 2,
    extra: 'UP TO 40% OFF',
    action: 'Shop now',
    category: null,
    onSale: true,
  },
  {
    id: 3,
    image: '/storefront/products/6439.jpg',
    lines: ['SHOP THE', 'HOTTEST', 'PRODUCTS'],
    strongLine: 1,
    action: 'Shop now',
    category: null,
  },
];

export const BRANDS = [
  { name: 'Hisense', image: '/storefront/brands/hisense.svg' },
  { name: 'Samsung', image: '/storefront/brands/samsung.svg' },
  { name: 'LG', image: '/storefront/brands/lg.svg' },
  { name: 'Kenwood', image: '/storefront/brands/kenwood.svg' },
  { name: 'Nikai', image: '/storefront/brands/nikai.svg' },
  { name: 'Westpoint', image: '/storefront/brands/westpoint.svg' },
];

export const PAYMENT_IMAGE = '/storefront/banners/payment-icon1.png';

/** Menu shortcuts shown on top of the department lists (same as the IKI storefront). */
export interface DeptLink {
  label: string;
  category: string | null;
  onSale?: boolean;
  featured?: boolean;
}

export const DEPT_SHORTCUTS: DeptLink[] = [
  { label: 'Value of the Day', category: null, onSale: true },
  { label: 'Top Offers', category: null, featured: true },
  { label: 'New Arrivals', category: null },
];

export const POPULAR_SUBCATS = ['refrigerators-freezers', 'cookers-ovens', 'washing-machines'];

export interface CategoryTree {
  departments: StorefrontCategory[];
  childrenOf: (parentId: number) => StorefrontCategory[];
  bySlug: (slug: string) => StorefrontCategory | undefined;
}

export function buildCategoryTree(categories: StorefrontCategory[]): CategoryTree {
  const departments = categories.filter((category) => category.parentId === null);
  return {
    departments,
    childrenOf: (parentId) => categories.filter((category) => category.parentId === parentId),
    bySlug: (slug) => categories.find((category) => category.slug === slug),
  };
}

/** Published count for a department including its subcategories. */
export function departmentTotal(tree: CategoryTree, department: StorefrontCategory): number {
  return tree.childrenOf(department.id).reduce((sum, child) => sum + child.productCount, department.productCount);
}

/** Storefront prices use the IKI "Sh 1,100,000" format (admin screens keep TSh). */
export function formatSh(value: number | null | undefined): string {
  const amount = Number(value ?? 0);
  return `Sh ${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

/** Shorter labels for the top navigation row (matches the IKI storefront). */
export const NAV_LABELS: Record<string, string> = {
  'electronics-computers': 'Electronics',
  electronics: 'Electronics',
};

export function navLabel(slug: string, fallback: string): string {
  return NAV_LABELS[slug] ?? fallback;
}

/** Upper navigation row (same departments as the IKI storefront header). */
export const NAV_DEPARTMENTS: { label: string; slug: string }[] = [
  { label: 'Home Appliances', slug: 'home-appliances' },
  { label: 'Kitchen & Dining', slug: 'kitchen-dining' },
  { label: 'TV, Audio & Sound', slug: 'tv-audio' },
  { label: 'Electronics', slug: 'electronics-computers' },
];
