import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { Skeleton } from '@/components/ui/Skeleton';

export function ProtectedRoute() {
  const { isAuthenticated, isBootstrapping } = useAppSelector((s) => s.auth);
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-4 h-64 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <Outlet />;
}

export function AdminRoute() {
  const { isAuthenticated, user, isBootstrapping } = useAppSelector((s) => s.auth);
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-6 h-80 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user?.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
