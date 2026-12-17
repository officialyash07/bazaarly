import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { useThrottle } from '@/hooks/useThrottle';
import { CartDrawer } from './CartDrawer';
import { Footer } from './Footer';
import { Header } from './Header';

export function StorefrontLayout() {
  const [rawScrollY, setRawScrollY] = useState(0);
  const scrollY = useThrottle(rawScrollY, 150);

  useEffect(() => {
    const onScroll = () => setRawScrollY(window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Header />
      <main className="flex-1">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
      <Footer />
      <CartDrawer />

      {scrollY > 480 && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          className="fixed bottom-5 left-5 z-30 inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-md transition-colors hover:bg-[var(--bg-elevated)]"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
