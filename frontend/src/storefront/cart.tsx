import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import type { Product } from '@/types';

export interface CartItem {
  productId: number;
  name: string;
  price: number;
  comparePrice: number | null;
  image: string | null;
  stock: number;
  categoryName: string | null;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  message: string | null;
  add: (product: Product, quantity?: number) => void;
  setQuantity: (productId: number, quantity: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
}

const STORAGE_KEY = 'iki_cart_v1';
const CartContext = createContext<CartContextValue | null>(null);

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CartItem>;
  return typeof item.productId === 'number'
    && typeof item.name === 'string'
    && typeof item.price === 'number'
    && typeof item.quantity === 'number'
    && item.quantity >= 1;
}

function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCartItem).map((item) => ({
      ...item,
      stock: typeof item.stock === 'number' ? item.stock : 0,
      image: item.image ?? null,
      comparePrice: item.comparePrice ?? null,
      categoryName: item.categoryName ?? null,
    }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => readCart());
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable */
    }
  }, [items]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const flash = useCallback((text: string) => {
    setMessage(text);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 3000);
  }, []);

  const add = useCallback((product: Product, quantity = 1) => {
    if (product.status !== 'published') {
      flash('This product is not available right now');
      return;
    }
    if (product.stock <= 0) {
      flash(`“${product.name}” is out of stock`);
      return;
    }
    const existing = items.find((item) => item.productId === product.id);
    const wanted = (existing?.quantity ?? 0) + quantity;
    const nextQuantity = Math.min(product.stock, wanted);
    const line: CartItem = {
      productId: product.id,
      name: product.name,
      price: product.price,
      comparePrice: product.comparePrice,
      image: product.image,
      stock: product.stock,
      categoryName: product.category?.name ?? null,
      quantity: nextQuantity,
    };
    setItems(existing
      ? items.map((item) => (item.productId === product.id ? line : item))
      : [...items, line]);
    flash(wanted > product.stock
      ? `Only ${product.stock} left of “${product.name}” — cart updated`
      : `Added “${product.name}” to cart`);
  }, [items, flash]);

  const setQuantity = useCallback((productId: number, quantity: number) => {
    const wanted = Number.isFinite(quantity) ? Math.floor(quantity) : 1;
    setItems((previous) => {
      if (wanted <= 0) return previous.filter((item) => item.productId !== productId);
      return previous.map((item) => {
        if (item.productId !== productId) return item;
        const cap = item.stock > 0 ? item.stock : 1;
        return { ...item, quantity: Math.max(1, Math.min(cap, wanted)) };
      });
    });
  }, []);

  const remove = useCallback((productId: number) => {
    setItems((previous) => previous.filter((item) => item.productId !== productId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(() => ({
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    message,
    add,
    setQuantity,
    remove,
    clear,
  }), [items, message, add, setQuantity, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}
