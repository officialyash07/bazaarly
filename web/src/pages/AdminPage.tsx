import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  FolderTree,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch } from '@/app/hooks';
import { Badge, OrderStatusBadge, StockBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { adminApi } from '@/features/admin/adminApi';
import { pushToast } from '@/features/ui/uiSlice';
import { formatDate, formatINR, getErrorMessage } from '@/lib/format';
import type { DiscountType, OrderStatus } from '@/types/api';

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'coupons';

export default function AdminPage() {
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('overview');

  // Product form state
  const [prodForm, setProdForm] = useState({
    categoryId: '',
    sku: '',
    title: '',
    brand: '',
    description: '',
    price: '',
    discountedPercentage: '0',
    stockQuantity: '10',
    lowStockThreshold: '5',
  });

  // Category form state
  const [catForm, setCatForm] = useState({ name: '', description: '' });

  // Coupon form state
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENTAGE' as DiscountType,
    discountValue: '10',
    minOrderAmount: '500',
    maxDiscountAmount: '500',
    usageLimit: '100',
  });

  const { data: dashboard, isLoading: dashLoading } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: adminApi.getDashboard,
    enabled: tab === 'overview',
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: adminApi.getCategories,
    enabled: tab === 'categories' || tab === 'products',
  });

  const { data: productsPage } = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: () => adminApi.getProducts({ page: 0, size: 30, sort: 'newest' }),
    enabled: tab === 'products',
  });

  const { data: ordersPage } = useQuery({
    queryKey: ['admin', 'orders'],
    queryFn: () => adminApi.getOrders({ page: 0, size: 30 }),
    enabled: tab === 'orders',
  });

  const { data: couponsPage } = useQuery({
    queryKey: ['admin', 'coupons'],
    queryFn: () => adminApi.getCoupons(0, 30),
    enabled: tab === 'coupons',
  });

  const notifyError = (title: string, err: unknown) => {
    dispatch(pushToast({ title, description: getErrorMessage(err), type: 'error' }));
  };

  const validateImageFile = (file: File): boolean => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      dispatch(pushToast({ title: 'Unsupported file type', description: 'Upload a JPG, PNG, or WEBP image.', type: 'error' }));
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      dispatch(pushToast({ title: 'File too large', description: 'Image must be 5 MB or smaller.', type: 'error' }));
      return false;
    }
    return true;
  };

  const createProductMut = useMutation({
    mutationFn: () =>
      adminApi.createProduct({
        categoryId: prodForm.categoryId || categories[0]?.id,
        sku: prodForm.sku,
        title: prodForm.title,
        brand: prodForm.brand || null,
        description: prodForm.description || prodForm.title,
        price: Number(prodForm.price),
        discountedPercentage: Number(prodForm.discountedPercentage) || 0,
        stockQuantity: Number(prodForm.stockQuantity) || 0,
        lowStockThreshold: Number(prodForm.lowStockThreshold) || 5,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      setProdForm({
        categoryId: '',
        sku: '',
        title: '',
        brand: '',
        description: '',
        price: '',
        discountedPercentage: '0',
        stockQuantity: '10',
        lowStockThreshold: '5',
      });
      dispatch(pushToast({ title: 'Product created', type: 'success' }));
    },
    onError: (e) => notifyError('Create product failed', e),
  });

  const toggleProductMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      adminApi.toggleProductStatus(id, active),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'products'] }),
    onError: (e) => notifyError('Status update failed', e),
  });

  const uploadThumbMut = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      adminApi.uploadProductThumbnail(id, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      dispatch(pushToast({ title: 'Thumbnail uploaded', type: 'success' }));
    },
    onError: (e) => notifyError('Thumbnail upload failed', e),
  });

  const createCatMut = useMutation({
    mutationFn: () => adminApi.createCategory(catForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      setCatForm({ name: '', description: '' });
      dispatch(pushToast({ title: 'Category created', type: 'success' }));
    },
    onError: (e) => notifyError('Create category failed', e),
  });

  const uploadCatImgMut = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      adminApi.uploadCategoryImage(id, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      dispatch(pushToast({ title: 'Category image uploaded', type: 'success' }));
    },
    onError: (e) => notifyError('Category image failed', e),
  });

  const updateOrderStatusMut = useMutation({
    mutationFn: ({ orderNumber, status }: { orderNumber: string; status: OrderStatus }) =>
      adminApi.updateOrderStatus(orderNumber, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      dispatch(pushToast({ title: 'Order status updated', type: 'success' }));
    },
    onError: (e) => notifyError('Status transition rejected', e),
  });

  const createCouponMut = useMutation({
    mutationFn: () => {
      const now = new Date();
      const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      return adminApi.createCoupon({
        code: couponForm.code.toUpperCase(),
        description: couponForm.description || null,
        discountType: couponForm.discountType,
        discountValue: Number(couponForm.discountValue),
        minOrderAmount: couponForm.minOrderAmount ? Number(couponForm.minOrderAmount) : null,
        maxDiscountAmount: couponForm.maxDiscountAmount ? Number(couponForm.maxDiscountAmount) : null,
        usageLimit: couponForm.usageLimit ? Number(couponForm.usageLimit) : null,
        validFrom: now.toISOString(),
        validUntil: nextMonth.toISOString(),
        isActive: true,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'coupons'] });
      setCouponForm({ ...couponForm, code: '', description: '' });
      dispatch(pushToast({ title: 'Coupon created', type: 'success' }));
    },
    onError: (e) => notifyError('Coupon creation failed', e),
  });

  const toggleCouponMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      adminApi.toggleCouponStatus(id, active),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'coupons'] }),
  });

  const deleteCouponMut = useMutation({
    mutationFn: adminApi.deleteCoupon,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'coupons'] }),
  });

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview & KPIs', icon: LayoutDashboard },
    { id: 'products', label: 'Products & Media', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'orders', label: 'Orders & Fulfillment', icon: ShoppingCart },
    { id: 'coupons', label: 'Promo Coupons', icon: Tag },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:flex-row">
      {/* Sidebar */}
      <aside className="flex w-full flex-col justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:w-64 lg:border-r lg:border-b-0">
        <div>
          <div className="flex items-center justify-between">
            <div>
              <span className="font-serif-display text-2xl">Bazaarly.</span>
              <p className="font-mono-code text-[10px] uppercase tracking-widest text-[var(--accent-primary)]">
                Admin Console
              </p>
            </div>
            <ThemeToggle />
          </div>

          <nav className="mt-8 flex flex-row gap-1 overflow-x-auto lg:flex-col">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Storefront
        </Link>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-10">
        {tab === 'overview' && (
          <div className="space-y-8">
            <h1 className="font-serif-display text-4xl">Operations Overview</h1>
            {dashLoading || !dashboard ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <p className="font-mono-code text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                      Total Revenue
                    </p>
                    <p className="mt-2 text-2xl font-bold text-[var(--status-success)]">
                      {formatINR(dashboard.totalRevenue)}
                    </p>
                  </div>
                  <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <p className="font-mono-code text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                      Total Orders
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {dashboard.totalOrders}
                    </p>
                  </div>
                  <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <p className="font-mono-code text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                      Low Stock Alerts
                    </p>
                    <p className="mt-2 text-2xl font-bold text-[var(--status-warning)]">
                      {dashboard.lowStockProducts.length} SKUs
                    </p>
                  </div>
                  <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <p className="font-mono-code text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                      Delivered
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {dashboard.orderCountsByStatus?.DELIVERED ?? 0}
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <h2 className="flex items-center gap-2 font-mono-code text-xs font-semibold uppercase tracking-wider text-[var(--status-warning)]">
                      <AlertTriangle className="h-4 w-4" /> Low Stock Products
                    </h2>
                    <div className="mt-4 space-y-2.5">
                      {dashboard.lowStockProducts.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)]">
                          All products are adequately stocked.
                        </p>
                      ) : (
                        dashboard.lowStockProducts.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 text-xs"
                          >
                            <span className="font-medium">{p.title}</span>
                            <StockBadge
                              status={p.stockStatus}
                              quantity={p.stockQuantity}
                            />
                          </div>
                        ))
                      )}
                    </div>
                  </section>

                  <section className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <h2 className="font-mono-code text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Top Selling Products
                    </h2>
                    <div className="mt-4 space-y-2.5">
                      {dashboard.topSellingProducts.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)]">
                          No sales data yet.
                        </p>
                      ) : (
                        dashboard.topSellingProducts.map((t) => (
                          <div
                            key={t.productId}
                            className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 text-xs"
                          >
                            <span className="font-medium">{t.title}</span>
                            <span className="font-mono-code">
                              {t.unitsSold} sold · {formatINR(t.revenue)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'products' && (
          <div className="space-y-8">
            <h1 className="font-serif-display text-4xl">Products & Media</h1>

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                createProductMut.mutate();
              }}
              className="grid gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:grid-cols-3"
            >
              <h2 className="font-serif-display text-xl sm:col-span-3">
                Create Product
              </h2>
              <select
                value={prodForm.categoryId || categories[0]?.id || ''}
                onChange={(e) =>
                  setProdForm({ ...prodForm, categoryId: e.target.value })
                }
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="SKU (e.g. BZ-EL-205)"
                value={prodForm.sku}
                onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Title"
                value={prodForm.title}
                onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })}
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <input
                placeholder="Brand"
                value={prodForm.brand}
                onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <input
                required
                type="number"
                step="0.01"
                placeholder="Price (₹)"
                value={prodForm.price}
                onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <input
                type="number"
                placeholder="Discount %"
                value={prodForm.discountedPercentage}
                onChange={(e) =>
                  setProdForm({ ...prodForm, discountedPercentage: e.target.value })
                }
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <input
                required
                type="number"
                placeholder="Stock Quantity"
                value={prodForm.stockQuantity}
                onChange={(e) =>
                  setProdForm({ ...prodForm, stockQuantity: e.target.value })
                }
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <input
                placeholder="Description"
                value={prodForm.description}
                onChange={(e) =>
                  setProdForm({ ...prodForm, description: e.target.value })
                }
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs sm:col-span-2"
              />
              <div className="sm:col-span-3">
                <Button type="submit" isLoading={createProductMut.isPending}>
                  Create Product
                </Button>
              </div>
            </form>

            <div className="space-y-2.5">
              {(productsPage?.content ?? []).map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 overflow-hidden rounded-[2px] bg-[var(--bg-elevated)]">
                      {p.thumbnailUrl && (
                        <img
                          src={p.thumbnailUrl}
                          alt={p.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div>
                      <p className="font-mono-code text-[11px] text-[var(--accent-primary)]">
                        {p.sku}
                      </p>
                      <p className="text-sm font-semibold">{p.title}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-bold">
                      {formatINR(p.discountedPrice)}
                    </span>
                    <StockBadge
                      status={p.stockStatus}
                      quantity={p.stockQuantity}
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-[2px] border border-[var(--border-strong)] px-2.5 py-1 text-xs hover:bg-[var(--bg-elevated)]">
                      <Upload className="h-3 w-3" /> Thumbnail
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0];
                          if (file && validateImageFile(file)) {
                            uploadThumbMut.mutate({ id: p.id, file });
                          }
                        }}
                      />
                    </label>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={toggleProductMut.isPending}
                      onClick={() =>
                        toggleProductMut.mutate({ id: p.id, active: !p.isActive })
                      }
                    >
                      {p.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'categories' && (
          <div className="space-y-8">
            <h1 className="font-serif-display text-4xl">Categories</h1>
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                createCatMut.mutate();
              }}
              className="flex flex-wrap gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <input
                required
                placeholder="Category Name"
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <input
                placeholder="Description"
                value={catForm.description}
                onChange={(e) =>
                  setCatForm({ ...catForm, description: e.target.value })
                }
                className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <Button type="submit" isLoading={createCatMut.isPending}>
                Create Category
              </Button>
            </form>

            <div className="grid gap-4 sm:grid-cols-2">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div>
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="font-mono-code text-[11px] text-[var(--text-muted)]">
                      /{c.slug} · {c.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-[2px] border border-[var(--border-strong)] px-2.5 py-1 text-xs">
                    <Upload className="h-3 w-3" /> Banner
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        const file = e.target.files?.[0];
                        if (file && validateImageFile(file)) {
                          uploadCatImgMut.mutate({ id: c.id, file });
                        }
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-6">
            <h1 className="font-serif-display text-4xl">
              Orders & Fulfillment
            </h1>
            <div className="space-y-3">
              {(ordersPage?.content ?? []).map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div>
                    <p className="font-mono-code text-xs font-semibold">
                      {ord.orderNumber}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {formatDate(ord.createdAt)} · {ord.paymentMethod} (
                      {ord.paymentStatus}) · {formatINR(ord.totalAmount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderStatusBadge status={ord.orderStatus} />
                    <select
                      disabled={updateOrderStatusMut.isPending}
                      value={ord.orderStatus}
                      onChange={(e) =>
                        updateOrderStatusMut.mutate({
                          orderNumber: ord.orderNumber,
                          status: e.target.value as OrderStatus,
                        })
                      }
                      aria-label={`Change status for ${ord.orderNumber}`}
                      className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs disabled:opacity-50"
                    >
                      {(
                        [
                          'PENDING_PAYMENT',
                          'CONFIRMED',
                          'PROCESSING',
                          'SHIPPED',
                          'DELIVERED',
                          'CANCELLED',
                        ] as const
                      ).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'coupons' && (
          <div className="space-y-8">
            <h1 className="font-serif-display text-4xl">Promo Coupons</h1>

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                createCouponMut.mutate();
              }}
              className="grid gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:grid-cols-3"
            >
              <input
                required
                placeholder="Code (e.g. FESTIVE20)"
                value={couponForm.code}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, code: e.target.value })
                }
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-code text-xs uppercase"
              />
              <select
                value={couponForm.discountType}
                onChange={(e) =>
                  setCouponForm({
                    ...couponForm,
                    discountType: e.target.value as DiscountType,
                  })
                }
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <option value="PERCENTAGE">PERCENTAGE</option>
                <option value="FIXED_AMOUNT">FIXED_AMOUNT</option>
              </select>
              <input
                required
                type="number"
                placeholder="Value"
                value={couponForm.discountValue}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, discountValue: e.target.value })
                }
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <input
                placeholder="Description"
                value={couponForm.description}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, description: e.target.value })
                }
                className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs sm:col-span-2"
              />
              <Button type="submit" isLoading={createCouponMut.isPending}>
                Create Coupon
              </Button>
            </form>

            <div className="space-y-2.5">
              {(couponsPage?.content ?? []).map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div>
                    <p className="font-mono-code text-xs font-bold text-[var(--accent-primary)]">
                      {c.code}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {c.description || `${c.discountType}: ${c.discountValue}`} ·
                      Used {c.usedCount}/{c.usageLimit ?? '∞'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={c.isActive ? 'success' : 'neutral'}>
                      {c.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={toggleCouponMut.isPending}
                      onClick={() =>
                        toggleCouponMut.mutate({ id: c.id, active: !c.isActive })
                      }
                    >
                      {c.isActive ? 'Disable' : 'Enable'}
                    </Button>
                    <button
                      type="button"
                      disabled={deleteCouponMut.isPending}
                      onClick={() => deleteCouponMut.mutate(c.id)}
                      aria-label={`Delete ${c.code}`}
                      className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-error)] disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
