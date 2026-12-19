import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MapPin, Plus, Tag, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAppDispatch } from '@/app/hooks';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { Skeleton } from '@/components/ui/Skeleton';
import { accountApi } from '@/features/account/accountApi';
import { useCart } from '@/features/cart/useCart';
import { pushToast } from '@/features/ui/uiSlice';
import { useThrottledCallback } from '@/hooks/useThrottle';
import { formatINR, getErrorMessage, sanitizeDigitsOnly } from '@/lib/format';
import { findMatchingState, locationApi } from '@/lib/locationApi';
import type {
  CouponValidationResponse,
  OrderResponse,
  PaymentMethod,
} from '@/types/api';

const addressSchema = z.object({
  recipientName: z.string().min(2).max(120),
  phoneNumber: z.string().regex(/^[0-9+\-\s]{7,20}$/, 'Invalid phone number'),
  addressLine1: z.string().min(3).max(255),
  addressLine2: z.string().max(255).optional(),
  landmark: z.string().max(255).optional(),
  city: z.string().min(2).max(100),
  state: z.string().min(2).max(100),
  pincode: z.string().regex(/^[0-9A-Za-z\-\s]{4,12}$/, 'Invalid pincode'),
  country: z.string().max(80).default('India'),
  addressType: z.enum(['HOME', 'WORK', 'OTHER']).default('HOME'),
  isDefault: z.boolean().default(false),
});

type AddressFormInput = z.input<typeof addressSchema>;
type AddressForm = z.output<typeof addressSchema>;

export default function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const dispatch = useAppDispatch();
  const { cart, isLoading: cartLoading } = useCart();

  const initialCoupon =
    (location.state as { couponCode?: string } | null)?.couponCode ?? '';

  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('STRIPE');
  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [appliedCoupon, setAppliedCoupon] =
    useState<CouponValidationResponse | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<OrderResponse | null>(null);
  const [idempotencyKey] = useState<string>(() => crypto.randomUUID());

  const { data: addresses = [], isLoading: addrLoading } = useQuery({
    queryKey: ['addresses'],
    queryFn: accountApi.getAddresses,
  });

  const effectiveAddressId =
    selectedAddressId ||
    (addresses.find((a) => a.isDefault) ?? addresses[0])?.id ||
    '';

  const {
    register,
    control,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddressFormInput, unknown, AddressForm>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      phoneNumber: '',
      state: 'Madhya Pradesh',
      city: 'Indore',
      country: 'India',
      addressType: 'HOME',
      isDefault: true,
    },
  });

  const watchedState = useWatch({ control, name: 'state' }) || 'Madhya Pradesh';
  const watchedCity = useWatch({ control, name: 'city' }) || '';

  const { data: indiaStates = [] } = useQuery({
    queryKey: ['csc-states', 'IN'],
    queryFn: () => locationApi.getStates('IN'),
    staleTime: Infinity,
    enabled: showAddAddress,
  });

  const matchedCheckoutState = findMatchingState(watchedState, indiaStates);
  const { data: stateCities = [] } = useQuery({
    queryKey: ['csc-cities', 'IN', matchedCheckoutState?.iso2],
    queryFn: () => locationApi.getCities('IN', matchedCheckoutState!.iso2),
    staleTime: Infinity,
    enabled: showAddAddress && Boolean(matchedCheckoutState?.iso2),
  });

  const stateNames = indiaStates.map((s) => s.name);
  if (watchedState && !stateNames.includes(watchedState)) {
    stateNames.unshift(watchedState);
  }
  const cityOptions = stateCities.map((c) => c.name);
  if (watchedCity && !cityOptions.includes(watchedCity)) {
    cityOptions.unshift(watchedCity);
  }

  const addAddressMutation = useMutation({
    mutationFn: accountApi.createAddress,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['addresses'] });
      setSelectedAddressId(created.id);
      setShowAddAddress(false);
      reset();
      dispatch(pushToast({ title: 'Address saved', type: 'success' }));
    },
    onError: (err) => {
      dispatch(
        pushToast({
          title: 'Could not save address',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
  });

  const validateCouponMutation = useMutation({
    mutationFn: (code: string) =>
      accountApi.validateCoupon(code.trim().toUpperCase(), cart.subtotal),
    onSuccess: (res) => {
      setAppliedCoupon(res);
      setCouponError(null);
    },
    onError: (err) => {
      setAppliedCoupon(null);
      setCouponError(getErrorMessage(err));
    },
  });

  const placeOrderMutation = useMutation({
    mutationFn: (payload: Parameters<typeof accountApi.placeOrder>[0]) =>
      accountApi.placeOrder(payload, idempotencyKey),
    onSuccess: (order) => {
      setPlacedOrder(order);
      qc.invalidateQueries({ queryKey: ['cart'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      dispatch(pushToast({ title: 'Order placed!', type: 'success' }));
    },
    onError: (err) => {
      dispatch(
        pushToast({
          title: 'Order could not be placed',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
  });

  // Throttled click protection on checkout submission
  const handlePlaceOrder = useThrottledCallback(() => {
    if (!effectiveAddressId || placeOrderMutation.isPending) return;
    placeOrderMutation.mutate({
      addressId: effectiveAddressId,
      paymentMethod,
      couponCode: appliedCoupon?.code ?? null,
    });
  }, 1500);

  const handleApplyCoupon = (e: FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    validateCouponMutation.mutate(couponInput);
  };

  if (placedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
          <div className="flex items-center gap-3 text-[var(--status-success)]">
            <CheckCircle2 className="h-6 w-6" />
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest">
              Order Placed · {placedOrder.orderStatus}
            </span>
          </div>
          <h1 className="mt-3 font-serif-display text-4xl text-[var(--text-primary)]">
            Thank you for your order
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Order reference:{' '}
            <span className="font-mono-code font-semibold text-[var(--text-primary)]">
              {placedOrder.orderNumber}
            </span>
          </p>

          {placedOrder.clientSecret && (
            <div className="mt-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 font-mono-code text-xs text-[var(--text-secondary)]">
              Stripe PaymentIntent initialized: {placedOrder.paymentIntentId}
            </div>
          )}

          <div className="mt-6 space-y-2 border-t border-[var(--border-subtle)] pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Payment Method</span>
              <span className="font-mono-code font-semibold">
                {placedOrder.paymentMethod} ({placedOrder.paymentStatus})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Total Paid / Due</span>
              <span className="text-lg font-bold text-[var(--text-primary)]">
                {formatINR(placedOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button onClick={() => navigate(`/account/orders/${placedOrder.orderNumber}`)}>
              View Order Details
            </Button>
            <Button variant="secondary" onClick={() => navigate('/catalog')}>
              Continue Shopping
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (cartLoading || addrLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-12">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-serif-display text-4xl text-[var(--text-primary)]">
          Nothing to Checkout
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Your shopping bag is currently empty.
        </p>
        <Link to="/catalog" className="mt-6 inline-block">
          <Button>Browse Catalog</Button>
        </Link>
      </div>
    );
  }

  const discount = appliedCoupon?.discountAmount ?? 0;
  const totalPayable = Math.max(0, cart.subtotal - discount);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
          1. Shipping Address · 2. Payment · 3. Confirm
        </p>
        <h1 className="mt-1 font-serif-display text-4xl text-[var(--text-primary)]">
          Checkout
        </h1>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {/* Address Book Picker */}
          <section className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                1. Delivery Address
              </h2>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAddAddress(true)}
              >
                <Plus className="h-3.5 w-3.5" /> Add New Address
              </Button>
            </div>

            {addresses.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                No saved addresses yet. Add a delivery address to continue.
              </p>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {addresses.map((addr) => {
                  const selected = addr.id === effectiveAddressId;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`flex flex-col gap-1.5 rounded-[2px] border p-4 text-left transition-colors ${
                        selected
                          ? 'border-2 border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {addr.recipientName}
                        </span>
                        <Badge>{addr.addressType}</Badge>
                        {addr.isDefault && (
                          <span className="rounded-[2px] bg-[var(--bg-inverse)] px-1.5 py-0.5 font-mono-code text-[10px] text-[var(--text-inverse)]">
                            DEFAULT
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {addr.addressLine1}
                        {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {addr.city}, {addr.state} {addr.pincode}
                      </p>
                      <p className="font-mono-code text-[11px] text-[var(--text-muted)]">
                        {addr.phoneNumber}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Payment Method */}
          <section className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              2. Payment Method
            </h2>
            <div className="mt-4 space-y-3">
              {(
                [
                  {
                    id: 'STRIPE' as const,
                    title: 'Card / UPI via Stripe (PaymentIntent)',
                    desc: 'Encrypted checkout powered by Stripe.',
                  },
                  {
                    id: 'COD' as const,
                    title: 'Cash on Delivery (COD)',
                    desc: 'Pay in cash or UPI upon delivery.',
                  },
                ] as const
              ).map((opt) => {
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`flex w-full items-center justify-between rounded-[2px] border p-4 text-left ${
                      active
                        ? 'border-2 border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {opt.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {opt.desc}
                      </p>
                    </div>
                    <Badge tone={active ? 'accent' : 'neutral'}>{opt.id}</Badge>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-4 lg:self-start">
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            Order Summary ({cart.totalItems})
          </h2>

          <div className="mt-4 max-h-60 space-y-2.5 overflow-y-auto border-b border-[var(--border-subtle)] pb-4">
            {cart.items.map((item) => (
              <div
                key={item.productId}
                className="flex justify-between gap-2 text-xs"
              >
                <span className="line-clamp-1 text-[var(--text-secondary)]">
                  {item.quantity}× {item.title}
                </span>
                <span className="shrink-0 font-semibold text-[var(--text-primary)]">
                  {formatINR(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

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
                placeholder="WELCOME10"
                className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-code text-xs uppercase"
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
              <p className="mt-1 text-xs text-[var(--status-error)]">
                {couponError}
              </p>
            )}
          </form>

          <div className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span>{formatINR(cart.subtotal)}</span>
            </div>
            {appliedCoupon && (
              <div className="flex justify-between text-[var(--status-success)]">
                <span>Discount ({appliedCoupon.code})</span>
                <span>−{formatINR(appliedCoupon.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[var(--border-subtle)] pt-3 text-base font-bold">
              <span>Total Payable</span>
              <span>{formatINR(totalPayable)}</span>
            </div>
          </div>

          <Button
            variant="accent"
            size="lg"
            disabled={!effectiveAddressId || cart.hasStockIssues}
            isLoading={placeOrderMutation.isPending}
            onClick={handlePlaceOrder}
            className="mt-5 w-full"
          >
            Place Order · {formatINR(totalPayable)}
          </Button>
        </aside>
      </div>

      {/* Add Address Modal */}
      {showAddAddress && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add delivery address"
        >
          <div
            onClick={() => setShowAddAddress(false)}
            className="fixed inset-0 bg-black/50"
          />
          <div className="relative z-10 w-full max-w-lg rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-serif-display text-2xl">Add New Address</h3>
              <button
                type="button"
                onClick={() => setShowAddAddress(false)}
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit((data) => addAddressMutation.mutate(data))}
              className="mt-4 grid grid-cols-2 gap-3"
            >
              <div className="col-span-2 sm:col-span-1">
                <label className="text-xs font-semibold">Recipient Name</label>
                <input
                  {...register('recipientName')}
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                />
                {errors.recipientName && (
                  <p className="text-[11px] text-[var(--status-error)]">
                    {errors.recipientName.message}
                  </p>
                )}
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="text-xs font-semibold">Phone Number</label>
                <Controller
                  name="phoneNumber"
                  control={control}
                  render={({ field }) => (
                    <PhoneInput
                      required
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      placeholder="9876543210"
                      className="mt-1"
                    />
                  )}
                />
                {errors.phoneNumber && (
                  <p className="text-[11px] text-[var(--status-error)]">
                    {errors.phoneNumber.message}
                  </p>
                )}
              </div>
              <div className="col-span-2">
                <label className="text-xs font-semibold">Address Line 1</label>
                <input
                  {...register('addressLine1')}
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">
                  Pincode (Auto-fills City & State)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="452010"
                  {...register('pincode', {
                    onChange: async (e) => {
                      const clean = sanitizeDigitsOnly(e.target.value, 6);
                      e.target.value = clean;
                      if (clean.length === 6) {
                        const found = await locationApi.lookupPincode(clean);
                        if (found) {
                          const matched = findMatchingState(found.state, indiaStates);
                          setValue('state', matched?.name ?? found.state, { shouldValidate: true });
                          setValue('city', found.city, { shouldValidate: true });
                        }
                      }
                    },
                  })}
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                />
                {errors.pincode && (
                  <p className="text-[11px] text-[var(--status-error)]">
                    {errors.pincode.message}
                  </p>
                )}
              </div>
              <div>
                <label className="text-xs font-semibold">Type</label>
                <select
                  {...register('addressType')}
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <option value="HOME">HOME</option>
                  <option value="WORK">WORK</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="text-xs font-semibold">State</label>
                <select
                  {...register('state', {
                    onChange: () => {
                      setValue('city', '');
                    },
                  })}
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  {stateNames.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="text-xs font-semibold">City</label>
                <select
                  {...register('city')}
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <option value="" disabled>
                    Select City
                  </option>
                  {cityOptions.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 mt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowAddAddress(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" isLoading={addAddressMutation.isPending}>
                  Save Address
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
