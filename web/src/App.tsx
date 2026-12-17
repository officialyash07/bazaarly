import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useAppDispatch } from '@/app/hooks';
import {
  AdminRoute,
  ProtectedRoute,
} from '@/components/layout/ProtectedRoute';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Skeleton } from '@/components/ui/Skeleton';
import { authApi } from '@/features/auth/authApi';
import { finishBootstrap, setCredentials } from '@/features/auth/authSlice';

const HomePage = lazy(() => import('@/pages/HomePage'));
const CatalogPage = lazy(() => import('@/pages/CatalogPage'));
const ProductDetailPage = lazy(() => import('@/pages/ProductDetailPage'));
const CartPage = lazy(() => import('@/pages/CartPage'));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const OAuth2CallbackPage = lazy(() => import('@/pages/OAuth2CallbackPage'));
const AccountPage = lazy(() => import('@/pages/AccountPage'));
const OrderDetailPage = lazy(() => import('@/pages/OrderDetailPage'));
const AdminPage = lazy(() => import('@/pages/AdminPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-12 sm:px-6 lg:px-8">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

export default function App() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let cancelled = false;
    // Silently restore session from HttpOnly refresh cookie if present
    authApi
      .refresh()
      .then((auth) => {
        if (!cancelled) {
          dispatch(
            setCredentials({ accessToken: auth.accessToken, user: auth.user }),
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          dispatch(finishBootstrap());
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<StorefrontLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/oauth2/callback" element={<OAuth2CallbackPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/account/addresses" element={<AccountPage />} />
            <Route path="/account/wishlist" element={<AccountPage />} />
            <Route path="/account/orders" element={<AccountPage />} />
            <Route
              path="/account/orders/:orderNumber"
              element={<OrderDetailPage />}
            />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
