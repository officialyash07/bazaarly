import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, Minus, Plus, Tag, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { accountApi } from '@/features/account/accountApi';
import { useCart } from '@/features/cart/useCart';
import { formatINR, getErrorMessage } from '@/lib/format';
import type { CouponValidationResponse } from '@/types/api';

export default function CartPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const { cart, updateQuantity, removeItem, clear, isProductPending } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] =
    useState<CouponValidationResponse | null>(null);
  const [couponSubtotal, setCouponSubtotal] = useState<number | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Clear stale coupon if bag subtotal changed after validation
  const activeCoupon =
    appliedCoupon && couponSubtotal === cart.subtotal ? appliedCoupon : null;

  const validateCouponMutation = useMutation({
    mutationFn: (code: string) =>
      accountApi.validateCoupon(code.trim().toUpperCase(), cart.subtotal),
    onSuccess: (res) => {
      setAppliedCoupon(res);
      setCouponSubtotal(cart.subtotal);
      setCouponError(null);
    },
    onError: (err) => {
      setAppliedCoupon(null);
      setCouponSubtotal(null);
      setCouponError(getErrorMessage(err));
    },
  });

  const handleApplyCoupon = (e: FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    if (!isAuthenticated) {
      setCouponError('Sign in to validate and apply promo codes.');
      return;
    }
    validateCouponMutation.mutate(couponInput);
  };

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-serif-display text-4xl text-[var(--text-primary)]">
          Your Bag is Empty
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Discover curated electronics, apparel, and homeware in our catalog.
        </p>
        <Link to="/catalog" className="mt-6 inline-block">
          <Button>Explore Catalog</Button>
        </Link>
      </div>
    );
  }

  const discount = activeCoupon?.discountAmount ?? 0;
  const finalTotal = Math.max(0, cart.subtotal - discount);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Shopping Bag
          </p>
          <h1 className="mt-1 font-serif-display text-4xl text-[var(--text-primary)]">
            {cart.totalItems} Item{cart.totalItems === 1 ? '' : 's'} in Bag
          </h1>
        </div>
        <button
          type="button"
          onClick={clear}
          className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--status-error)]"
        >
          Clear Bag
        </button>
      </div>

      {cart.hasStockIssues && (
        <div className="mt-6 flex items-center gap-2.5 rounded-[2px] border border-[var(--status-warning)] bg-[var(--status-warning-soft)] p-4 text-sm text-[var(--status-warning)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Some items in your bag exceed available stock. Please update
            quantities before proceeding to checkout.
          </span>
        </div>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Items */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          {cart.items.map((item) => (
            <div
              key={item.productId}
              className="flex flex-col gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center"
            >
              <Link
                to={`/products/${item.slug}`}
                className="h-28 w-24 shrink-0 overflow-hidden rounded-[2px] bg-[var(--bg-elevated)]"
              >
                {item.thumbnailUrl && (
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </Link>

              <div className="min-w-0 flex-1">
                <p className="font-mono-code text-[11px] text-[var(--text-muted)]">
                  SKU: {item.sku}
                </p>
                <Link
                  to={`/products/${item.slug}`}
                  className="mt-0.5 block text-base font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                >
                  {item.title}
                </Link>
                <div className="mt-1 flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {formatINR(item.discountedPrice)}
                  </span>
                  {item.unitPrice > item.discountedPrice && (
                    <span className="text-[var(--text-muted)] line-through">
                      {formatINR(item.unitPrice)}
                    </span>
                  )}
                  {!item.inStock && <Badge tone="error">OUT_OF_STOCK</Badge>}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="inline-flex items-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.productId, item.quantity - 1)
                    }
                    disabled={item.quantity <= 1}
                    aria-label="Decrease quantity"
                    className="p-2 text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono-code text-xs">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.productId, item.quantity + 1)
                    }
                    disabled={item.quantity >= Math.min(item.availableStock, 50)}
                    aria-label="Increase quantity"
                    className="p-2 text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <span className="w-24 text-right text-sm font-bold text-[var(--text-primary)]">
                  {formatINR(item.lineTotal)}
                </span>

                <button
                  type="button"
                  disabled={isProductPending(item.productId)}
                  onClick={() => removeItem(item.productId)}
                  aria-label={`Remove ${item.title}`}
                  className="text-[var(--text-muted)] hover:text-[var(--status-error)] disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Summary & Coupon */}
        <aside className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-4 lg:self-start">
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Order Summary
          </p>

          <div className="mt-4 space-y-2.5 border-b border-[var(--border-subtle)] pb-4 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span className="font-medium text-[var(--text-primary)]">
                {formatINR(cart.subtotal)}
              </span>
            </div>
            {activeCoupon && (
              <div className="flex justify-between text-[var(--status-success)]">
                <span>Coupon ({activeCoupon.code})</span>
                <span>−{formatINR(activeCoupon.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Shipping</span>
              <span className="text-[var(--text-secondary)]">
                Calculated at checkout
              </span>
            </div>
          </div>

          {/* Coupon Form */}
          <form onSubmit={handleApplyCoupon} className="mt-4">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Tag className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Promo Code
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="WELCOME10 or BAZAAR500"
                className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-code text-xs uppercase text-[var(--text-primary)]"
              />
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                isLoading={validateCouponMutation.isPending}
              >
                Apply
              </Button>
            </div>
            {couponError && (
              <p className="mt-1.5 text-xs text-[var(--status-error)]">
                {couponError}
              </p>
            )}
            {activeCoupon && (
              <p className="mt-1.5 text-xs text-[var(--status-success)]">
                {activeCoupon.description || 'Coupon applied!'}
              </p>
            )}
          </form>

          <div className="mt-5 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-4">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              Estimated Total
            </span>
            <span className="text-xl font-bold text-[var(--text-primary)]">
              {formatINR(finalTotal)}
            </span>
          </div>

          <Button
            variant="accent"
            size="lg"
            disabled={cart.hasStockIssues}
            onClick={() =>
              navigate('/checkout', {
                state: { couponCode: activeCoupon?.code },
              })
            }
            className="mt-5 w-full"
          >
            Proceed to Checkout →
          </Button>
        </aside>
      </div>
    </div>
  );
}
