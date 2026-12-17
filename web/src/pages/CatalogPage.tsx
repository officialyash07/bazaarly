import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/ui/Button';
import { PriceRangeSlider } from '@/components/ui/PriceRangeSlider';
import { ProductCard } from '@/components/ui/ProductCard';
import { ProductCardSkeleton } from '@/components/ui/Skeleton';
import { catalogApi, type ProductQueryParams } from '@/features/catalog/catalogApi';
import { setMobileFilterOpen } from '@/features/ui/uiSlice';
import { useDebounce } from '@/hooks/useDebounce';

type SortOption = NonNullable<ProductQueryParams['sort']>;

export default function CatalogPage() {
  const dispatch = useAppDispatch();
  const mobileFilterOpen = useAppSelector((s) => s.ui.mobileFilterOpen);
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get('q') ?? '';
  const urlCategory = searchParams.get('category') ?? '';
  const urlBrand = searchParams.get('brand') ?? '';
  const urlMinPrice = searchParams.get('minPrice') ?? '';
  const urlMaxPrice = searchParams.get('maxPrice') ?? '';
  const urlMinRating = searchParams.get('minRating') ?? '';
  const urlInStock = searchParams.get('inStockOnly') === 'true';
  const urlSort = (searchParams.get('sort') as SortOption) || 'newest';
  const urlPage = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);

  // Local controlled inputs for debounced search & price range
  const [qInput, setQInput] = useState(urlQ);
  const [minPriceInput, setMinPriceInput] = useState(urlMinPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(urlMaxPrice);
  const [syncedUrl, setSyncedUrl] = useState({
    q: urlQ,
    min: urlMinPrice,
    max: urlMaxPrice,
  });

  if (
    urlQ !== syncedUrl.q ||
    urlMinPrice !== syncedUrl.min ||
    urlMaxPrice !== syncedUrl.max
  ) {
    setSyncedUrl({ q: urlQ, min: urlMinPrice, max: urlMaxPrice });
    setQInput(urlQ);
    setMinPriceInput(urlMinPrice);
    setMaxPriceInput(urlMaxPrice);
  }

  const debouncedQ = useDebounce(qInput, 350);
  const debouncedMinPrice = useDebounce(minPriceInput, 400);
  const debouncedMaxPrice = useDebounce(maxPriceInput, 400);

  // Push debounced values into URL search params only once debounce settles to current input
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    let changed = false;

    const syncKey = (key: string, debouncedVal: string, liveVal: string) => {
      if (debouncedVal !== liveVal) return;
      const trimmed = debouncedVal.trim();
      const current = next.get(key) ?? '';
      if (trimmed !== current) {
        if (trimmed) next.set(key, trimmed);
        else next.delete(key);
        next.set('page', '0');
        changed = true;
      }
    };

    syncKey('q', debouncedQ, qInput);
    syncKey('minPrice', debouncedMinPrice, minPriceInput);
    syncKey('maxPrice', debouncedMaxPrice, maxPriceInput);

    if (changed) {
      setSearchParams(next, { replace: true });
    }
  }, [
    debouncedQ,
    qInput,
    debouncedMinPrice,
    minPriceInput,
    debouncedMaxPrice,
    maxPriceInput,
    searchParams,
    setSearchParams,
  ]);

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '0');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setQInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams(new URLSearchParams());
  };

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
  });

  const queryParams: ProductQueryParams = {
    q: urlQ || undefined,
    category: urlCategory || undefined,
    brand: urlBrand || undefined,
    minPrice: urlMinPrice ? Number(urlMinPrice) : undefined,
    maxPrice: urlMaxPrice ? Number(urlMaxPrice) : undefined,
    minRating: urlMinRating ? Number(urlMinRating) : undefined,
    inStockOnly: urlInStock || undefined,
    sort: urlSort,
    page: urlPage,
    size: 12,
  };

  const { data: pageData, isLoading, isFetching } = useQuery({
    queryKey: ['products', queryParams],
    queryFn: () => catalogApi.getProducts(queryParams),
  });

  const filterSidebar = (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <span className="font-mono-code text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
          Filters
        </span>
        <button
          type="button"
          onClick={clearFilters}
          className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
        >
          Reset all
        </button>
      </div>

      {/* Search */}
      <div>
        <label className="block text-xs font-semibold text-[var(--text-primary)]">
          Keyword or SKU
        </label>
        <input
          type="search"
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="Search title, brand, SKU..."
          className="mt-1.5 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
        />
      </div>

      {/* Category */}
      <div>
        <p className="text-xs font-semibold text-[var(--text-primary)]">
          Category
        </p>
        <div className="mt-2 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => updateParam('category', null)}
            className={`text-left text-xs ${
              !urlCategory
                ? 'font-semibold text-[var(--accent-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam('category', cat.slug)}
              className={`text-left text-xs ${
                urlCategory === cat.slug
                  ? 'font-semibold text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Brand */}
      <div>
        <p className="text-xs font-semibold text-[var(--text-primary)]">
          Brand
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {['Sony', 'Apple', 'Nike', 'Aesop', 'Nothing', 'Keychron'].map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => updateParam('brand', urlBrand === b ? null : b)}
              className={`rounded-[2px] border px-2.5 py-1 text-xs ${
                urlBrand === b
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range Slider */}
      <div>
        <p className="mb-2 text-xs font-semibold text-[var(--text-primary)]">
          Price Range
        </p>
        <PriceRangeSlider
          min={0}
          max={50000}
          step={500}
          valueMin={minPriceInput ? Number(minPriceInput) : 0}
          valueMax={maxPriceInput ? Number(maxPriceInput) : 50000}
          onChange={(nextMin, nextMax) => {
            setMinPriceInput(nextMin > 0 ? String(nextMin) : '');
            setMaxPriceInput(nextMax < 50000 ? String(nextMax) : '');
          }}
        />
      </div>

      {/* Minimum Rating */}
      <div>
        <p className="text-xs font-semibold text-[var(--text-primary)]">
          Minimum Rating
        </p>
        <div className="mt-2 flex flex-col gap-1.5">
          {['4', '3'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => updateParam('minRating', urlMinRating === r ? null : r)}
              className={`text-left text-xs ${
                urlMinRating === r
                  ? 'font-semibold text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              ★ {r}.0 & above
            </button>
          ))}
        </div>
      </div>

      {/* In-Stock Toggle */}
      <label className="flex cursor-pointer items-center justify-between border-t border-[var(--border-subtle)] pt-4">
        <span className="text-xs font-semibold text-[var(--text-primary)]">
          In-stock only
        </span>
        <input
          type="checkbox"
          checked={urlInStock}
          onChange={(e) =>
            updateParam('inStockOnly', e.target.checked ? 'true' : null)
          }
          className="h-4 w-4 accent-[var(--accent-primary)]"
        />
      </label>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Catalog {urlCategory ? `/ ${urlCategory}` : ''}
          </p>
          <h1 className="mt-1 font-serif-display text-4xl text-[var(--text-primary)]">
            {urlQ ? `Results for “${urlQ}”` : 'Curated Collection'}
          </h1>
          {pageData && (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {pageData.totalElements} products found
              {isFetching ? ' · Updating...' : ''}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => dispatch(setMobileFilterOpen(true))}
            className="lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </Button>

          <select
            value={urlSort}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Sort products"
            className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
            <option value="discount">Biggest Discount</option>
          </select>
        </div>
      </div>

      {/* Main Grid */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <aside className="hidden rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-3 lg:block lg:self-start">
          {filterSidebar}
        </aside>

        <div className="lg:col-span-9">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : !pageData || pageData.content.length === 0 ? (
            <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
              <p className="font-serif-display text-3xl text-[var(--text-primary)]">
                No matching products
              </p>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Try adjusting your search query, price bounds, or filters.
              </p>
              <Button className="mt-5" variant="secondary" onClick={clearFilters}>
                Clear all filters
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {pageData.content.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {/* Pagination */}
              {pageData.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-between border-t border-[var(--border-subtle)] pt-6">
                  <span className="font-mono-code text-xs text-[var(--text-secondary)]">
                    Page {pageData.page + 1} of {pageData.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pageData.first}
                      onClick={() =>
                        updateParam('page', String(pageData.page - 1))
                      }
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pageData.last}
                      onClick={() =>
                        updateParam('page', String(pageData.page + 1))
                      }
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
        >
          <div
            onClick={() => dispatch(setMobileFilterOpen(false))}
            className="fixed inset-0 bg-black/50"
          />
          <div className="relative z-10 h-full w-80 max-w-full overflow-y-auto bg-[var(--bg-surface)] p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <span className="font-serif-display text-2xl">Filters</span>
              <button
                type="button"
                onClick={() => dispatch(setMobileFilterOpen(false))}
                aria-label="Close filters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {filterSidebar}
          </div>
        </div>
      )}
    </div>
  );
}
