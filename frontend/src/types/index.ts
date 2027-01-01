export interface CategoryRef {
  id: number;
  name: string;
}

export type ProductStatus = 'draft' | 'published';

export interface ProductImage {
  id: number;
  path: string;
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string | null;
  shortDescription: string | null;
  description?: string | null;
  images?: ProductImage[];
  price: number;
  comparePrice: number | null;
  stock: number;
  status: ProductStatus;
  isFeatured: boolean;
  category: CategoryRef | null;
  image: string | null;
  imageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductInput {
  name: string;
  slug?: string;
  sku?: string | null;
  category_id?: number | null;
  price: number | string;
  compare_price?: number | string | null;
  stock?: number | string;
  status?: ProductStatus;
  is_featured?: boolean;
  short_description?: string | null;
  description?: string | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ProductListResponse {
  data: Product[];
  meta: PaginationMeta;
}

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  productCount: number;
  publishedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryListResponse {
  data: Category[];
}

export interface CategoryInput {
  name: string;
  slug?: string;
  description?: string | null;
  image?: string | null;
  parent_id?: number | null;
  is_active?: boolean;
  sort_order?: number;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export interface LoginResponse {
  token: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: AdminUser;
}

export interface StorefrontCategory {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  productCount: number;
  sortOrder: number;
  createdAt: string;
}

export interface StorefrontCategoryListResponse {
  data: StorefrontCategory[];
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}
