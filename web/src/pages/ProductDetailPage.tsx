import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Minus, Plus, ShoppingBag, Star, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Badge, StockBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useCart } from '@/features/cart/useCart';
import { catalogApi } from '@/features/catalog/catalogApi';
import { pushToast } from '@/features/ui/uiSlice';
import { useWishlist } from '@/features/wishlist/useWishlist';
import { formatDate, formatINR, getErrorMessage } from '@/lib/format';

export default function ProductDetailPage() {
  const { slug = '' } = useParams();
  const qc = useQueryClient();
  const dispatch = useAppDispatch();
  const { isAuthenticated, user } = useAppSelector((s) => s.auth);
  const { addItem, isProductPending } = useCart();
  const { isWishlisted, toggle, isWishlistPending } = useWishlist();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => catalogApi.getProductBySlug(slug),
    enabled: Boolean(slug),
  });

  const { data: reviewsPage } = useQuery({
    queryKey: ['reviews', slug],
    queryFn: () => catalogApi.getProductReviews(slug, 0, 10),
    enabled: Boolean(slug),
  });

  const createReviewMutation = useMutation({
    mutationFn: () =>
      catalogApi.createReview(product!.id, {
        rating: reviewRating,
        title: reviewTitle.trim() || undefined,
        comment: reviewComment.trim() || undefined,
      }),
    onSuccess: () => {
      setReviewTitle('');
      setReviewComment('');
      qc.invalidateQueries({ queryKey: ['reviews', slug] });
      qc.invalidateQueries({ queryKey: ['product', slug] });
      dispatch(pushToast({ title: 'Review published', type: 'success' }));
    },
    onError: (err) => {
      dispatch(
        pushToast({
          title: 'Could not submit review',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
  });

  const deleteReviewMutation = useMutation({
    mutationFn: (reviewId: string) => catalogApi.deleteReview(reviewId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reviews', slug] });
      qc.invalidateQueries({ queryKey: ['product', slug] });
      dispatch(pushToast({ title: 'Review deleted', type: 'info' }));
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-8">
        <Skeleton className="aspect-square w-full" />
        <div className="space-y-4">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-serif-display text-4xl text-[var(--text-primary)]">
          Product Not Found
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          This product may have been archived or moved.
        </p>
        <Link to="/catalog" className="mt-6 inline-block">
          <Button>Return to Catalog</Button>
        </Link>
      </div>
    );
  }

  // Sort gallery with isPrimary first, then displayOrder; fallback to thumbnailUrl
  const sortedGallery = [...(product.images ?? [])].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return a.displayOrder - b.displayOrder;
  });

  const galleryUrls =
    sortedGallery.length > 0
      ? sortedGallery.map((img) => img.imageUrl)
      : product.thumbnailUrl
        ? [product.thumbnailUrl]
        : [];

  const activeImage = galleryUrls[selectedImageIdx] ?? galleryUrls[0];
  const hasDiscount = Number(product.discountedPercentage) > 0;
  const isOutOfStock = product.stockStatus === 'OUT_OF_STOCK';
  const maxQty = Math.min(Math.max(1, product.stockQuantity), 50);
  const saved = isWishlisted(product.id);

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    createReviewMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-8 flex items-center justify-between border-b border-[var(--border-subtle)] pb-4 text-xs text-[var(--text-secondary)]"
      >
        <div className="flex items-center gap-2">
          <Link to="/" className="hover:text-[var(--text-primary)]">
            Home
          </Link>
          <span>/</span>
          <Link
            to={`/catalog?category=${product.category.slug}`}
            className="hover:text-[var(--text-primary)]"
          >
            {product.category.name}
          </Link>
          <span>/</span>
          <span className="font-medium text-[var(--text-primary)]">
            {product.title}
          </span>
        </div>
        <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
          SKU: {product.sku}
        </span>
      </nav>

      {/* Main PDP Split */}
      <div className="grid gap-12 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-6">
          <div className="aspect-square overflow-hidden rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
            {activeImage ? (
              <img
                src={activeImage}
                alt={product.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center font-mono-code text-xs text-[var(--text-muted)]">
                NO IMAGE
              </div>
            )}
          </div>

          {galleryUrls.length > 1 && (
            <div className="mt-3 flex gap-3 overflow-x-auto">
              {galleryUrls.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View product image ${idx + 1}`}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-[2px] border ${
                    idx === selectedImageIdx
                      ? 'border-2 border-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={url}
                    alt={`${product.title} view ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info & Purchase Box */}
        <div className="flex flex-col gap-5 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-3">
            {product.brand && (
              <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[var(--accent-primary)]">
                {product.brand}
              </span>
            )}
            <StockBadge
              status={product.stockStatus}
              quantity={product.stockQuantity}
            />
          </div>

          <h1 className="font-serif-display text-4xl leading-tight text-[var(--text-primary)] sm:text-5xl">
            {product.title}
          </h1>

          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Star className="h-4 w-4 fill-current text-[var(--accent-primary)]" />
            <span className="font-semibold text-[var(--text-primary)]">
              {Number(product.averageRating).toFixed(1)}
            </span>
            <span>({product.reviewCount} reviews)</span>
          </div>

          <div className="flex items-baseline gap-3 border-y border-[var(--border-subtle)] py-4">
            <span className="text-3xl font-bold text-[var(--text-primary)]">
              {formatINR(product.discountedPrice)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-lg text-[var(--text-muted)] line-through">
                  {formatINR(product.price)}
                </span>
                <Badge tone="accent">
                  -{Math.round(Number(product.discountedPercentage))}% OFF
                </Badge>
              </>
            )}
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            {product.description}
          </p>

          {/* Quantity + Add to Bag + Wishlist */}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1 || isOutOfStock}
                aria-label="Decrease quantity"
                className="p-3 text-[var(--text-primary)] disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-10 text-center font-mono-code text-sm">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                disabled={quantity >= maxQty || isOutOfStock}
                aria-label="Increase quantity"
                className="p-3 text-[var(--text-primary)] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <Button
              size="lg"
              disabled={isOutOfStock}
              isLoading={isProductPending(product.id)}
              onClick={() => addItem(product, quantity)}
              className="flex-1 sm:flex-none"
            >
              <ShoppingBag className="h-4 w-4" />
              {isOutOfStock
                ? 'Out of Stock'
                : `Add to Bag — ${formatINR(product.discountedPrice * quantity)}`}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              disabled={isWishlistPending(product.id)}
              onClick={() => toggle(product.id)}
              aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            >
              <Heart
                className={`h-4 w-4 ${
                  saved ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]' : ''
                }`}
              />
              {saved ? 'Saved' : 'Wishlist'}
            </Button>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 border-t border-[var(--border-subtle)] pt-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-serif-display text-3xl text-[var(--text-primary)]">
              Customer Reviews ({product.reviewCount})
            </h2>

            <div className="mt-6 flex flex-col gap-4">
              {!reviewsPage || reviewsPage.content.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  No reviews yet. Be the first to share your experience.
                </p>
              ) : (
                reviewsPage.content.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {rev.authorName}
                          </span>
                          {rev.verifiedPurchase && (
                            <Badge tone="success">VERIFIED PURCHASE</Badge>
                          )}
                        </div>
                        <p className="mt-1 font-mono-code text-[11px] text-[var(--text-muted)]">
                          {'★'.repeat(rev.rating)}
                          {'☆'.repeat(5 - rev.rating)} · {formatDate(rev.createdAt)}
                        </p>
                      </div>
                      {user?.id === rev.userId && (
                        <button
                          type="button"
                          disabled={deleteReviewMutation.isPending}
                          onClick={() => deleteReviewMutation.mutate(rev.id)}
                          aria-label="Delete your review"
                          className="text-[var(--text-muted)] hover:text-[var(--status-error)] disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    {rev.title && (
                      <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                        {rev.title}
                      </h3>
                    )}
                    {rev.comment && (
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        {rev.comment}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <h3 className="font-serif-display text-2xl text-[var(--text-primary)]">
                Write a Review
              </h3>
              {!isAuthenticated ? (
                <p className="mt-3 text-sm text-[var(--text-secondary)]">
                  Please{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-[var(--accent-primary)] underline"
                  >
                    sign in
                  </Link>{' '}
                  to publish a verified review.
                </p>
              ) : (
                <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-primary)]">
                      Rating
                    </label>
                    <div
                      className="mt-1.5 flex items-center gap-1.5"
                      role="radiogroup"
                      aria-label="Product rating"
                    >
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= (hoverRating ?? reviewRating);
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(null)}
                            aria-label={`Rate ${star} out of 5 stars`}
                            aria-checked={reviewRating === star}
                            role="radio"
                            className="rounded p-1 transition-transform hover:scale-110"
                          >
                            <Star
                              className={`h-5 w-5 ${
                                active
                                  ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]'
                                  : 'text-[var(--border-strong)]'
                              }`}
                            />
                          </button>
                        );
                      })}
                      <span className="ml-2 font-mono-code text-xs text-[var(--text-secondary)]">
                        {hoverRating ?? reviewRating}/5
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-primary)]">
                      Headline (optional)
                    </label>
                    <input
                      type="text"
                      maxLength={150}
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Sum up your experience"
                      className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-primary)]">
                      Review (optional)
                    </label>
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="What stood out about build, fit, or performance?"
                      className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <Button
                    type="submit"
                    isLoading={createReviewMutation.isPending}
                    className="w-full"
                  >
                    Publish Review
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
