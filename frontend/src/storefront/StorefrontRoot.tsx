import { Route, Routes } from 'react-router-dom';
import './storefront.css';
import { CartProvider } from './cart';
import StorefrontLayout from './StorefrontLayout';
import StorefrontHome from './StorefrontHome';
import StorefrontNotFound from './StorefrontNotFound';
import CartPage from './CartPage';
import CheckoutPage from './CheckoutPage';
import AccountPage from './AccountPage';
import OrderDetailPage from './OrderDetailPage';
import CustomerLoginPage from './CustomerLoginPage';
import CustomerRegisterPage from './CustomerRegisterPage';
import RequireCustomer from './RequireCustomer';

/** All public storefront routes (lazy-loaded from App so their CSS/JS stay in separate chunks). */
export default function StorefrontRoot() {
  return (
    <CartProvider>
      <Routes>
        <Route element={<StorefrontLayout />}>
          <Route index element={<StorefrontHome />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="account/login" element={<CustomerLoginPage />} />
          <Route path="account/register" element={<CustomerRegisterPage />} />
          <Route path="account" element={<RequireCustomer><AccountPage /></RequireCustomer>} />
          <Route path="account/orders" element={<RequireCustomer><AccountPage /></RequireCustomer>} />
          <Route path="account/orders/:id" element={<RequireCustomer><OrderDetailPage /></RequireCustomer>} />
          <Route path="*" element={<StorefrontNotFound />} />
        </Route>
      </Routes>
    </CartProvider>
  );
}
