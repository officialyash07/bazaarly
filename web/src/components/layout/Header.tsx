import { useQuery } from '@tanstack/react-query';
import {
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useCart } from '@/features/cart/useCart';
import { catalogApi } from '@/features/catalog/catalogApi';
import { setCartDrawerOpen, setMobileNavOpen } from '@/features/ui/uiSlice';
import { useWishlist } from '@/features/wishlist/useWishlist';
import { useThrottle } from '@/hooks/useThrottle';

function getInitials(name: string | undefined): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Header() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAppSelector((s) => s.auth);
  const mobileNavOpen = useAppSelector((s) => s.ui.mobileNavOpen);
  const { cart } = useCart();
  const { count: wishlistCount } = useWishlist();

  const [searchTerm, setSearchTerm] = useState('');
  const [rawScrollY, setRawScrollY] = useState(0);
  const scrollY = useThrottle(rawScrollY, 100);

  useEffect(() => {
    const onScroll = () => setRawScrollY(window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    dispatch(setMobileNavOpen(false));
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog');
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-shadow ${
        scrollY > 24 ? 'shadow-sm' : ''
      }`}
    >
      {/* Promo Strip */}
      <div className="bg-[var(--bg-inverse)] px-4 py-2 text-center font-mono-code text-[11px] tracking-wider text-[var(--text-inverse)]">
        COMPLIMENTARY SHIPPING ON ORDERS ABOVE ₹1,999 · USE CODE{' '}
        <span className="font-semibold text-[var(--accent-primary)]">
          WELCOME10
        </span>{' '}
        FOR 10% OFF
      </div>

      {/* Main Navigation Bar */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <button
              type="button"
              onClick={() => dispatch(setMobileNavOpen(!mobileNavOpen))}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[var(--border-subtle)] text-[var(--text-primary)] lg:hidden"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>

            <Link
              to="/"
              className="font-serif-display text-3xl tracking-tight text-[var(--text-primary)]"
            >
              Bazaarly.
            </Link>

            <nav
              aria-label="Primary categories"
              className="hidden items-center gap-5 lg:flex"
            >
              <Link
                to="/catalog"
                className="shrink-0 whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
              >
                All
              </Link>
              {categories.slice(0, 4).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/catalog?category=${cat.slug}`}
                  className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  {cat.name}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <form
              onSubmit={handleSearch}
              className="hidden items-center rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 md:flex"
            >
              <Search className="mr-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search products or SKU..."
                aria-label="Search products"
                className="w-44 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none lg:w-56"
              />
            </form>

            <ThemeToggle />

            <Link
              to="/account/wishlist"
              aria-label={`Wishlist (${wishlistCount} items)`}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Heart className="h-4 w-4" />
              {wishlistCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 font-mono-code text-[10px] font-semibold text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {isAuthenticated && user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                aria-label="Admin console"
                className="hidden items-center gap-1.5 rounded-[2px] border border-[var(--accent-primary)] bg-[var(--accent-soft)] px-2.5 py-1.5 font-mono-code text-[11px] font-medium text-[var(--accent-primary)] sm:inline-flex"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                ADMIN
              </Link>
            )}

            <Link
              to={isAuthenticated ? '/account' : '/login'}
              aria-label={isAuthenticated ? 'My account' : 'Sign in'}
              className={
                isAuthenticated
                  ? 'inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                  : 'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }
            >
              {isAuthenticated ? (
                user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-mono-code text-[11px] font-semibold">
                    {getInitials(user?.fullName)}
                  </span>
                )
              ) : (
                <>
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Sign In</span>
                </>
              )}
            </Link>

            <button
              type="button"
              onClick={() => dispatch(setCartDrawerOpen(true))}
              aria-label={`Open shopping bag with ${cart.totalItems} items`}
              className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-[2px] bg-[var(--bg-inverse)] px-3.5 text-xs font-semibold text-[var(--text-inverse)] transition-opacity hover:opacity-90"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span>Bag ({cart.totalItems})</span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 lg:hidden">
            <form onSubmit={handleSearch} className="mb-4 flex gap-2">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search products or SKU..."
                className="flex-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="rounded-[2px] bg-[var(--bg-inverse)] px-4 text-xs font-semibold text-[var(--text-inverse)]"
              >
                Search
              </button>
            </form>
            <div className="flex flex-col gap-2">
              <Link
                to="/catalog"
                onClick={() => dispatch(setMobileNavOpen(false))}
                className="py-1.5 text-sm font-semibold text-[var(--text-primary)]"
              >
                All Products
              </Link>
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/catalog?category=${cat.slug}`}
                  onClick={() => dispatch(setMobileNavOpen(false))}
                  className="py-1.5 text-sm text-[var(--text-secondary)]"
                >
                  {cat.name}
                </Link>
              ))}
              {isAuthenticated && user?.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  onClick={() => dispatch(setMobileNavOpen(false))}
                  className="py-1.5 font-mono-code text-xs font-semibold text-[var(--accent-primary)]"
                >
                  ADMIN CONSOLE →
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
