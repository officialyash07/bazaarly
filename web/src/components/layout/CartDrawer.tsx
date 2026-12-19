import { AlertTriangle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/features/cart/useCart';
import { setCartDrawerOpen } from '@/features/ui/uiSlice';
import { formatINR } from '@/lib/format';

export function CartDrawer() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const open = useAppSelector((s) => s.ui.cartDrawerOpen);
  const { cart, updateQuantity, removeItem, isProductPending } = useCart();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dispatch(setCartDrawerOpen(false));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, dispatch]);

  if (!open) return null;

  const close = () => dispatch(setCartDrawerOpen(false));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      {/* Backdrop */}
      <div
        onClick={close}
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-2">
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Your Bag
            </h2>
            <span className="font-mono-code text-xs text-[var(--text-muted)]">
              ({cart.totalItems})
            </span>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close bag"
            className="rounded-[2px] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-[var(--text-muted)]" />
              <p className="mt-3 font-serif-display text-2xl text-[var(--text-primary)]">
                Your bag is empty
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Explore our curated collection to add items.
              </p>
              <Button
                className="mt-5"
                onClick={() => {
                  close();
                  navigate('/catalog');
                }}
              >
                Browse Catalog
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {cart.hasStockIssues && (
                <div className="flex items-start gap-2 rounded-[2px] border border-[var(--status-warning)] bg-[var(--status-warning-soft)] p-3 text-xs text-[var(--status-warning)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    One or more items exceed current stock. Adjust quantities
                    before checkout.
                  </span>
                </div>
              )}

              {cart.items.map((item) => (
                <div
                  key={item.productId}
                  className="flex gap-3.5 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                >
                  <Link
                    to={`/products/${item.slug}`}
                    onClick={close}
                    className="h-20 w-16 shrink-0 overflow-hidden rounded-[2px] bg-[var(--bg-elevated)]"
                  >
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/products/${item.slug}`}
                        onClick={close}
                        className="line-clamp-2 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                      >
                        {item.title}
                      </Link>
                      <button
                        type="button"
                        disabled={isProductPending(item.productId)}
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${item.title}`}
                        className="text-[var(--text-muted)] hover:text-[var(--status-error)] disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {!item.inStock && (
                      <span className="font-mono-code text-[10px] text-[var(--status-error)]">
                        OUT_OF_STOCK
                      </span>
                    )}

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity - 1)
                          }
                          disabled={item.quantity <= 1}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-[var(--text-primary)] disabled:opacity-40"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 font-mono-code text-xs">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity + 1)
                          }
                          disabled={
                            item.quantity >= Math.min(item.availableStock, 50)
                          }
                          aria-label="Increase quantity"
                          className="p-1.5 text-[var(--text-primary)] disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {formatINR(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span className="text-base font-bold text-[var(--text-primary)]">
                {formatINR(cart.subtotal)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              Promo codes (e.g. WELCOME10) can be applied in bag or checkout.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                onClick={() => {
                  close();
                  navigate('/cart');
                }}
              >
                View Full Bag
              </Button>
              <Button
                variant="accent"
                disabled={cart.hasStockIssues}
                onClick={() => {
                  close();
                  navigate('/checkout');
                }}
              >
                Checkout
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
