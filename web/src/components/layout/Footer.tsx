import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiClient } from '@/lib/axios';
import type { CouponResponse } from '@/types/api';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  const { data: activeCoupons = [] } = useQuery({
    queryKey: ['public-active-coupons'],
    queryFn: async () => {
      const { data } = await apiClient.get<CouponResponse[]>('/coupons/active');
      return data;
    },
    staleTime: 1000 * 60 * 2,
  });

  return (
    <footer className="mt-auto border-t border-[var(--border-subtle)] bg-[var(--bg-inverse)] text-[var(--text-inverse)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <span className="font-serif-display text-3xl">Bazaarly.</span>
          <p className="mt-3 text-xs leading-relaxed opacity-75">
            Editorial modern commerce — curated acoustics, architectural
            homeware, and everyday essentials crafted to last.
          </p>
        </div>
        <div>
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
            Shop
          </p>
          <ul className="mt-3 space-y-2 text-xs opacity-80">
            <li>
              <Link to="/catalog" className="hover:underline">
                All Products
              </Link>
            </li>
            <li>
              <Link to="/catalog?sort=rating" className="hover:underline">
                Top Rated
              </Link>
            </li>
            <li>
              <Link to="/catalog?sort=discount" className="hover:underline">
                Curated Offers
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
            Account
          </p>
          <ul className="mt-3 space-y-2 text-xs opacity-80">
            <li>
              <Link to="/account" className="hover:underline">
                Profile & Addresses
              </Link>
            </li>
            <li>
              <Link to="/account/orders" className="hover:underline">
                Order History
              </Link>
            </li>
            <li>
              <Link to="/cart" className="hover:underline">
                Shopping Bag
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
            Active Codes
          </p>
          {activeCoupons.length === 0 ? (
            <p className="mt-3 font-mono-code text-xs opacity-70">
              No codes available
            </p>
          ) : (
            <div className="mt-3 space-y-1.5">
              {activeCoupons.slice(0, 2).map((c) => (
                <p key={c.id} className="font-mono-code text-xs opacity-85">
                  <span className="font-semibold">{c.code}</span>
                  {c.description ? ` · ${c.description}` : ''}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center font-mono-code text-[11px] opacity-60">
        © {CURRENT_YEAR} BAZAARLY COMMERCE · BUILT WITH SPRING BOOT & REACT
      </div>
    </footer>
  );
}
