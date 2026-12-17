import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ShieldCheck, Sparkles, Star, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { ProductCard } from '@/components/ui/ProductCard';
import { ProductCardSkeleton, Skeleton } from '@/components/ui/Skeleton';
import { catalogApi } from '@/features/catalog/catalogApi';
import { formatINR } from '@/lib/format';

export default function HomePage() {
  const { data: categories = [], isLoading: catLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
  });

  const { data: productsPage, isLoading: prodLoading } = useQuery({
    queryKey: ['products', { page: 0, size: 8, sort: 'newest' }],
    queryFn: () => catalogApi.getProducts({ page: 0, size: 8, sort: 'newest' }),
  });

  const featured = productsPage?.content?.[0];

  return (
    <div>
      {/* Editorial Hero */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <p className="font-mono-code text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Autumn / Winter Curation · Issue 04
            </p>
            <h1 className="mt-4 font-serif-display text-5xl leading-[1.04] tracking-tight text-[var(--text-primary)] sm:text-6xl">
              Objects of Quiet Utility & Lasting Craft
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
              Discover flagship acoustics, architectural homeware, and
              considered everyday essentials — curated with transparent pricing
              and express dispatch across India.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/catalog">
                <Button size="lg">
                  Explore Catalog <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/catalog?sort=discount">
                <Button variant="secondary" size="lg">
                  Seasonal Offers
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              {featured?.thumbnailUrl ? (
                <img
                  src={featured.thumbnailUrl}
                  alt={featured.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-mono-code text-xs text-[var(--text-muted)]">
                  CURATED SHOWCASE
                </div>
              )}

              {featured && (
                <Link
                  to={`/products/${featured.slug}`}
                  className="absolute bottom-5 left-5 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 py-3 backdrop-blur-xs transition-colors hover:border-[var(--accent-primary)]"
                >
                  <p className="font-mono-code text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                    Featured · {featured.brand || featured.category.name}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                    {featured.title}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-[var(--text-secondary)]">
                    {formatINR(featured.discountedPrice)}
                  </p>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between">
            <div>
              <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                Departments
              </p>
              <h2 className="mt-1 font-serif-display text-3xl text-[var(--text-primary)]">
                Shop by Category
              </h2>
            </div>
            <Link
              to="/catalog"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              View all →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {catLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-48 w-full" />
                ))
              : categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/catalog?category=${cat.slug}`}
                    className="group flex flex-col gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="aspect-[16/10] overflow-hidden rounded-[2px] bg-[var(--bg-elevated)]">
                      {cat.imageUrl ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : null}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                        {cat.name}
                      </h3>
                      <p className="mt-0.5 font-mono-code text-[11px] text-[var(--text-muted)]">
                        /{cat.slug}
                      </p>
                    </div>
                  </Link>
                ))}
          </div>
        </div>
      </section>

      {/* Curated Product Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              Latest Arrivals
            </p>
            <h2 className="mt-1 font-serif-display text-3xl text-[var(--text-primary)]">
              Curated Essentials
            </h2>
          </div>
          <Link
            to="/catalog"
            className="text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
          >
            Browse full catalog →
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {prodLoading
            ? Array.from({ length: 8 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))
            : (productsPage?.content ?? []).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
                Testimonials
              </p>
              <h2 className="mt-1 font-serif-display text-3xl text-[var(--text-primary)]">
                Voices from the Community
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Verified buyers across India
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                quote:
                  'The Sony WH-1000XM5 arrived the very next afternoon in Indore. Packaging was immaculate and the noise cancellation transformed my studio commute.',
                author: 'Rohan Verma',
                location: 'Indore · Verified Buyer',
                product: 'Sony WH-1000XM5',
              },
              {
                quote:
                  'Bazaarly curates objects that actually last. My Nordic Brass Desk Lamp and Merino Wool Desk Mat completely elevated my home workspace.',
                author: 'Ananya Deshmukh',
                location: 'Bengaluru · Verified Buyer',
                product: 'Nordic Matte Brass Desk Lamp',
              },
              {
                quote:
                  'Transparent pricing, instant WELCOME10 discount at checkout, and effortless UPI payment. Easily the cleanest shopping experience online.',
                author: 'Kabir Mehta',
                location: 'Mumbai · Verified Buyer',
                product: 'Keychron K2 Pro',
              },
            ].map((t) => (
              <blockquote
                key={t.author}
                className="flex flex-col justify-between gap-5 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
              >
                <div>
                  <div className="flex gap-1 text-[var(--accent-primary)]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-[var(--text-primary)]">
                    “{t.quote}”
                  </p>
                </div>
                <footer className="border-t border-[var(--border-subtle)] pt-3">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {t.author}
                  </p>
                  <p className="mt-0.5 font-mono-code text-[10px] text-[var(--text-muted)]">
                    {t.location} · {t.product}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* Value Propositions */}
      <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3.5">
            <Truck className="mt-0.5 h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h3 className="font-mono-code text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Express Dispatch
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Same-day dispatch on orders confirmed before 2 PM IST.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h3 className="font-mono-code text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Stripe & COD Ready
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Encrypted Stripe PaymentIntent checkout or Cash on Delivery.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <Sparkles className="mt-0.5 h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h3 className="font-mono-code text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Promo Codes Active
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Use <code className="font-mono-code font-semibold">WELCOME10</code>{' '}
                or <code className="font-mono-code font-semibold">BAZAAR500</code>{' '}
                at checkout.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
