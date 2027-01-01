import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from '@/components/layout/AdminLayout';
import RequireAdmin from '@/components/auth/RequireAdmin';
import AdminLoginPage from '@/pages/AdminLoginPage';
import DashboardPage from '@/pages/DashboardPage';
import ProductsPage from '@/pages/ProductsPage';
import CategoriesPage from '@/pages/CategoriesPage';
import OrdersPage from '@/pages/OrdersPage';
import CustomersPage from '@/pages/CustomersPage';
import SettingsPage from '@/pages/SettingsPage';
import NotFoundPage from '@/pages/NotFoundPage';

const PublicLandingPage = lazy(() => import('@/pages/PublicLandingPage'));

export default function App() {
  return (
    <Routes>
      {/* Admin sign in */}
      <Route path="/auth/admin/login" element={<AdminLoginPage />} />

      {/* Admin area — everything below requires a signed-in admin */}
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Storefront: /, /cart, /checkout, /account/* */}
      <Route
        path="/*"
        element={
          <Suspense fallback={null}>
            <PublicLandingPage />
          </Suspense>
        }
      />
    </Routes>
  );
}
