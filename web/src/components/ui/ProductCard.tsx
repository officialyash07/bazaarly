import { useQueryClient } from "@tanstack/react-query";
import { Heart, ShoppingBag, Star } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { catalogApi } from "@/features/catalog/catalogApi";
import { useCart } from "@/features/cart/useCart";
import { useWishlist } from "@/features/wishlist/useWishlist";
import { formatINR } from "@/lib/format";
import type { ProductSummaryResponse } from "@/types/api";

export function ProductCard({ product }: { product: ProductSummaryResponse }) {
    const qc = useQueryClient();
    const { addItem, isProductPending } = useCart();
    const { isWishlisted, toggle, isWishlistPending } = useWishlist();
    const [imgLoaded, setImgLoaded] = useState(false);
    const [imgError, setImgError] = useState(false);
    const saved = isWishlisted(product.id);

    const handlePrefetch = () => {
        qc.prefetchQuery({
            queryKey: ["product", product.slug],
            queryFn: () => catalogApi.getProductBySlug(product.slug),
            staleTime: 1000 * 60 * 5,
        });
    };

    const hasDiscount = Number(product.discountedPercentage) > 0;
    const isOutOfStock = product.stockStatus === "OUT_OF_STOCK";

    return (
        <article
            onMouseEnter={handlePrefetch}
            onFocus={handlePrefetch}
            className="group flex flex-col gap-3"
        >
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                {!imgLoaded && !imgError && product.thumbnailUrl && (
                    <div
                        className="skeleton-shimmer absolute inset-0"
                        aria-hidden="true"
                    />
                )}
                <Link
                    to={`/products/${product.slug}`}
                    className="block h-full w-full"
                >
                    {product.thumbnailUrl && !imgError ? (
                        <img
                            src={product.thumbnailUrl}
                            alt={product.title}
                            loading="lazy"
                            onLoad={() => setImgLoaded(true)}
                            onError={() => setImgError(true)}
                            className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
                                imgLoaded ? "opacity-100" : "opacity-0"
                            }`}
                        />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center font-mono-code text-xs text-[var(--text-muted)]">
                            NO IMAGE
                        </div>
                    )}
                </Link>

                {/* Top-left discount / out-of-stock badge */}
                <div className="absolute top-3 left-3 flex flex-col gap-1">
                    {hasDiscount && (
                        <span className="rounded-[2px] bg-[var(--accent-soft)] px-2 py-0.5 font-mono-code text-[11px] font-medium text-[var(--accent-primary)]">
                            -{Math.round(Number(product.discountedPercentage))}%
                        </span>
                    )}
                    {isOutOfStock && (
                        <span className="rounded-[2px] bg-[var(--status-error-soft)] px-2 py-0.5 font-mono-code text-[11px] font-medium text-[var(--status-error)]">
                            OUT_OF_STOCK
                        </span>
                    )}
                </div>

                {/* Top-right wishlist toggle */}
                <button
                    type="button"
                    disabled={isWishlistPending(product.id)}
                    onClick={() => toggle(product.id)}
                    aria-label={
                        saved
                            ? `Remove ${product.title} from wishlist`
                            : `Save ${product.title} to wishlist`
                    }
                    className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--text-primary)] backdrop-blur-xs transition-colors hover:border-[var(--border-strong)] disabled:opacity-50"
                >
                    <Heart
                        className={`h-4 w-4 ${
                            saved
                                ? "fill-[var(--accent-primary)] text-[var(--accent-primary)]"
                                : ""
                        }`}
                    />
                </button>

                {/* Hover Quick Add */}
                {!isOutOfStock && (
                    <button
                        type="button"
                        disabled={isProductPending(product.id)}
                        onClick={() => addItem(product, 1)}
                        aria-label={`Add ${product.title} to bag`}
                        className="absolute right-3 bottom-3 left-3 flex translate-y-2 items-center justify-center gap-2 rounded-[2px] bg-[var(--bg-inverse)] py-2.5 text-xs font-semibold text-[var(--text-inverse)] opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 disabled:opacity-50"
                    >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Quick Add
                    </button>
                )}
            </div>

            <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
                        {product.brand || product.category?.name || "Bazaarly"}
                    </span>
                    {product.reviewCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
                            <Star className="h-3 w-3 fill-current text-[var(--accent-primary)]" />
                            {Number(product.averageRating).toFixed(1)}
                        </span>
                    )}
                </div>

                <Link
                    to={`/products/${product.slug}`}
                    className="line-clamp-1 text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                >
                    {product.title}
                </Link>

                <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                        {formatINR(product.discountedPrice)}
                    </span>
                    {hasDiscount && (
                        <span className="text-xs text-[var(--text-muted)] line-through">
                            {formatINR(product.price)}
                        </span>
                    )}
                    {product.stockStatus === "LOW_STOCK" && (
                        <span className="font-mono-code text-[10px] font-medium text-[var(--status-warning)]">
                            · Low stock
                        </span>
                    )}
                </div>
            </div>
        </article>
    );
}
