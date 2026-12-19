import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Heart,
  LogOut,
  MapPin,
  Package,
  ShoppingBag,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch } from '@/app/hooks';
import { Badge, OrderStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { Skeleton } from '@/components/ui/Skeleton';
import { accountApi } from '@/features/account/accountApi';
import { authApi } from '@/features/auth/authApi';
import { clearAuth, updateAuthUser } from '@/features/auth/authSlice';
import { pushToast } from '@/features/ui/uiSlice';
import { useWishlist } from '@/features/wishlist/useWishlist';
import { formatDate, formatINR, getErrorMessage, sanitizeDigitsOnly } from '@/lib/format';
import { findMatchingState, locationApi } from '@/lib/locationApi';
import type { Gender } from '@/types/api';

type Tab = 'profile' | 'addresses' | 'wishlist' | 'orders';

export default function AccountPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const qc = useQueryClient();

  const tab: Tab = location.pathname.includes('/addresses')
    ? 'addresses'
    : location.pathname.includes('/wishlist')
      ? 'wishlist'
      : location.pathname.includes('/orders')
        ? 'orders'
        : 'profile';

  const { data: profile, isLoading: profLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: accountApi.getProfile,
  });

  const { data: addresses = [] } = useQuery({
    queryKey: ['addresses'],
    queryFn: accountApi.getAddresses,
    enabled: tab === 'addresses',
  });

  const { data: ordersPage } = useQuery({
    queryKey: ['orders', 0],
    queryFn: () => accountApi.getOrders(0, 10),
    enabled: tab === 'orders',
  });

  const {
    items: wishlistItems,
    toggle: toggleWishlist,
    moveToCart,
    isMovingToCart,
  } = useWishlist();

  // Profile form state (synced cleanly when profile loads)
  const [syncedProfileId, setSyncedProfileId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  if (profile && profile.id !== syncedProfileId) {
    setSyncedProfileId(profile.id);
    setFullName(profile.fullName);
    setPhoneNumber(profile.phoneNumber ?? '');
    setGender(profile.gender ?? '');
  }

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Quick add address state
  const [addrForm, setAddrForm] = useState({
    recipientName: '',
    phoneNumber: '',
    addressLine1: '',
    city: 'Indore',
    state: 'Madhya Pradesh',
    pincode: '',
  });
  const [pincodeLoading, setPincodeLoading] = useState(false);

  const { data: indiaStates = [] } = useQuery({
    queryKey: ['csc-states', 'IN'],
    queryFn: () => locationApi.getStates('IN'),
    staleTime: Infinity,
    enabled: tab === 'addresses',
  });

  const matchedAccountState = findMatchingState(addrForm.state, indiaStates);
  const { data: stateCities = [] } = useQuery({
    queryKey: ['csc-cities', 'IN', matchedAccountState?.iso2],
    queryFn: () => locationApi.getCities('IN', matchedAccountState!.iso2),
    staleTime: Infinity,
    enabled: tab === 'addresses' && Boolean(matchedAccountState?.iso2),
  });

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      accountApi.updateProfile({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim() || null,
        gender: gender || null,
      }),
    onSuccess: (updated) => {
      qc.setQueryData(['profile'], updated);
      dispatch(updateAuthUser({ fullName: updated.fullName, phoneNumber: updated.phoneNumber }));
      dispatch(pushToast({ title: 'Profile updated', type: 'success' }));
    },
    onError: (err) => {
      dispatch(pushToast({ title: 'Update failed', description: getErrorMessage(err), type: 'error' }));
    },
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: accountApi.uploadAvatar,
    onSuccess: (updated) => {
      qc.setQueryData(['profile'], updated);
      dispatch(updateAuthUser({ avatarUrl: updated.avatarUrl }));
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      setAvatarPreview(null);
      dispatch(pushToast({ title: 'Avatar updated', type: 'success' }));
    },
    onError: (err) => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      setAvatarPreview(null);
      dispatch(pushToast({ title: 'Upload failed', description: getErrorMessage(err), type: 'error' }));
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      accountApi.changePassword({
        currentPassword: profile?.hashPassword ? currentPassword : undefined,
        newPassword,
      }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      dispatch(pushToast({ title: 'Password updated', type: 'success' }));
    },
    onError: (err) => {
      dispatch(pushToast({ title: 'Password update failed', description: getErrorMessage(err), type: 'error' }));
    },
  });

  const createAddressMutation = useMutation({
    mutationFn: accountApi.createAddress,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['addresses'] });
      setAddrForm({ recipientName: '', phoneNumber: '', addressLine1: '', city: '', state: '', pincode: '' });
      dispatch(pushToast({ title: 'Address added', type: 'success' }));
    },
    onError: (err) => {
      dispatch(pushToast({ title: 'Could not add address', description: getErrorMessage(err), type: 'error' }));
    },
  });

  const setDefaultAddrMutation = useMutation({
    mutationFn: accountApi.setDefaultAddress,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }),
  });

  const deleteAddrMutation = useMutation({
    mutationFn: accountApi.deleteAddress,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }),
  });

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      dispatch(pushToast({ title: 'Unsupported file type', description: 'Please choose a JPG, PNG, or WEBP image.', type: 'error' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      dispatch(pushToast({ title: 'File too large', description: 'Avatar image must be 5 MB or smaller.', type: 'error' }));
      return;
    }
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarPreview(URL.createObjectURL(file));
    uploadAvatarMutation.mutate(file);
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // clear local auth regardless
    }
    dispatch(clearAuth());
    qc.clear();
    navigate('/');
  };

  const tabs: Array<{ id: Tab; label: string; icon: typeof UserIcon; path: string }> = [
    { id: 'profile', label: 'Profile & Security', icon: UserIcon, path: '/account' },
    { id: 'addresses', label: 'Address Book', icon: MapPin, path: '/account/addresses' },
    { id: 'wishlist', label: 'Saved Wishlist', icon: Heart, path: '/account/wishlist' },
    { id: 'orders', label: 'Order History', icon: Package, path: '/account/orders' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Customer Portal
          </p>
          <h1 className="mt-1 font-serif-display text-4xl text-[var(--text-primary)]">
            My Account
          </h1>
        </div>
        <Button variant="secondary" size="sm" onClick={handleLogout}>
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </Button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Sidebar Tabs */}
        <nav className="flex flex-col gap-1.5 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-3 lg:self-start">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => navigate(t.path)}
                className={`flex items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* Tab Content */}
        <div className="space-y-6 lg:col-span-9">
          {tab === 'profile' && (
            <>
              {profLoading || !profile ? (
                <Skeleton className="h-64 w-full" />
              ) : (
                <>
                  <div className="flex flex-col items-start gap-6 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)]">
                      {avatarPreview || profile.avatarUrl ? (
                        <img
                          src={avatarPreview || profile.avatarUrl!}
                          alt={profile.fullName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif-display text-2xl text-[var(--text-muted)]">
                          {profile.fullName.charAt(0)}
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                        {profile.fullName}
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {profile.email}
                      </p>
                      <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadAvatarMutation.isPending
                          ? 'Uploading...'
                          : 'Upload Avatar (JPG/PNG/WEBP ≤ 5MB)'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleAvatarChange}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      updateProfileMutation.mutate();
                    }}
                    className="grid gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:grid-cols-2"
                  >
                    <h3 className="font-serif-display text-xl sm:col-span-2">
                      Personal Details
                    </h3>
                    <div>
                      <label className="text-xs font-semibold">Full Name</label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">Phone Number</label>
                      <PhoneInput
                        value={phoneNumber}
                        onChange={setPhoneNumber}
                        placeholder="9876543210"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">Gender</label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value as Gender | '')}
                        className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                      >
                        <option value="">Prefer not to specify</option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                        <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                      </select>
                    </div>
                    <div className="flex items-end sm:col-span-2">
                      <Button
                        type="submit"
                        isLoading={updateProfileMutation.isPending}
                      >
                        Save Profile
                      </Button>
                    </div>
                  </form>

                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      changePasswordMutation.mutate();
                    }}
                    className="grid gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:grid-cols-2"
                  >
                    <h3 className="font-serif-display text-xl sm:col-span-2">
                      {profile.hashPassword ? 'Change Password' : 'Set Password'}
                    </h3>
                    {profile.hashPassword && (
                      <div>
                        <label className="text-xs font-semibold">
                          Current Password
                        </label>
                        <PasswordInput
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          required
                          className="mt-1"
                        />
                      </div>
                    )}
                    <div>
                      <label className="text-xs font-semibold">New Password</label>
                      <PasswordInput
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={8}
                        className="mt-1"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Button
                        type="submit"
                        variant="secondary"
                        isLoading={changePasswordMutation.isPending}
                      >
                        Update Password
                      </Button>
                    </div>
                  </form>
                </>
              )}
            </>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="flex flex-col justify-between gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">
                          {addr.recipientName}
                        </span>
                        <Badge>{addr.addressType}</Badge>
                        {addr.isDefault && <Badge tone="accent">DEFAULT</Badge>}
                      </div>
                      <p className="mt-2 text-xs text-[var(--text-secondary)]">
                        {addr.addressLine1}, {addr.city}, {addr.state}{' '}
                        {addr.pincode}
                      </p>
                      <p className="mt-1 font-mono-code text-[11px] text-[var(--text-muted)]">
                        {addr.phoneNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          disabled={setDefaultAddrMutation.isPending}
                          onClick={() => setDefaultAddrMutation.mutate(addr.id)}
                          className="font-semibold text-[var(--accent-primary)] hover:underline disabled:opacity-40"
                        >
                          Set as Default
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={deleteAddrMutation.isPending}
                        onClick={() => deleteAddrMutation.mutate(addr.id)}
                        className="ml-auto text-[var(--text-muted)] hover:text-[var(--status-error)] disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  createAddressMutation.mutate({
                    ...addrForm,
                    country: 'India',
                    addressType: 'HOME',
                  });
                }}
                className="grid gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:grid-cols-2"
              >
                <h3 className="font-serif-display text-xl sm:col-span-2">
                  Add Address (Max 10)
                </h3>
                <input
                  required
                  placeholder="Recipient Name"
                  value={addrForm.recipientName}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, recipientName: e.target.value })
                  }
                  className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                />
                <PhoneInput
                  required
                  value={addrForm.phoneNumber}
                  onChange={(val) =>
                    setAddrForm({ ...addrForm, phoneNumber: val })
                  }
                  placeholder="9876543210"
                />
                <input
                  required
                  placeholder="Address Line 1"
                  value={addrForm.addressLine1}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, addressLine1: e.target.value })
                  }
                  className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs sm:col-span-2"
                />
                <div className="relative">
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    placeholder="Pincode (e.g. 452010)"
                    value={addrForm.pincode}
                    onChange={async (e) => {
                      const clean = sanitizeDigitsOnly(e.target.value, 6);
                      setAddrForm((prev) => ({ ...prev, pincode: clean }));
                      if (clean.length === 6) {
                        setPincodeLoading(true);
                        const found = await locationApi.lookupPincode(clean);
                        setPincodeLoading(false);
                        if (found) {
                          const matched = findMatchingState(found.state, indiaStates);
                          setAddrForm((prev) => ({
                            ...prev,
                            state: matched?.name ?? found.state,
                            city: found.city,
                          }));
                        }
                      }
                    }}
                    className="w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  />
                  {pincodeLoading && (
                    <span className="absolute top-1/2 right-2.5 -translate-y-1/2 font-mono-code text-[10px] text-[var(--accent-primary)]">
                      Looking up...
                    </span>
                  )}
                </div>
                <select
                  required
                  aria-label="State"
                  value={addrForm.state}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setAddrForm({
                      ...addrForm,
                      state: nextState,
                      city: '',
                    });
                  }}
                  className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  {indiaStates.length === 0 ? (
                    <option value={addrForm.state}>{addrForm.state}</option>
                  ) : (
                    (addrForm.state &&
                    !indiaStates.some((s) => s.name === addrForm.state)
                      ? [{ name: addrForm.state, iso2: '' }, ...indiaStates]
                      : indiaStates
                    ).map((st) => (
                      <option key={st.name} value={st.name}>
                        {st.name}
                      </option>
                    ))
                  )}
                </select>
                <select
                  required
                  aria-label="City"
                  value={addrForm.city}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, city: e.target.value })
                  }
                  className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <option value="" disabled>
                    Select City
                  </option>
                  {(() => {
                    const names = stateCities.map((c) => c.name);
                    if (addrForm.city && !names.includes(addrForm.city)) {
                      names.unshift(addrForm.city);
                    }
                    return names.map((ct) => (
                      <option key={ct} value={ct}>
                        {ct}
                      </option>
                    ));
                  })()}
                </select>
                <div className="sm:col-span-2">
                  <Button
                    type="submit"
                    isLoading={createAddressMutation.isPending}
                  >
                    Save Address
                  </Button>
                </div>
              </form>
            </div>
          )}

          {tab === 'wishlist' && (
            <div className="space-y-4">
              {wishlistItems.length === 0 ? (
                <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center">
                  <p className="font-serif-display text-2xl">
                    Your wishlist is empty
                  </p>
                  <Link to="/catalog" className="mt-4 inline-block">
                    <Button variant="secondary">Explore Catalog</Button>
                  </Link>
                </div>
              ) : (
                wishlistItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-14 overflow-hidden rounded-[2px] bg-[var(--bg-elevated)]">
                        {item.thumbnailUrl && (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div>
                        <Link
                          to={`/products/${item.slug}`}
                          className="text-sm font-semibold hover:text-[var(--accent-primary)]"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs font-bold">
                          {formatINR(item.discountedPrice)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        disabled={!item.inStock || isMovingToCart}
                        onClick={() => moveToCart(item.productId)}
                      >
                        <ShoppingBag className="h-3.5 w-3.5" /> Move to Bag
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => toggleWishlist(item.productId)}
                        aria-label={`Remove ${item.title} from wishlist`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-3">
              {!ordersPage || ordersPage.content.length === 0 ? (
                <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center">
                  <p className="font-serif-display text-2xl">No orders yet</p>
                  <Link to="/catalog" className="mt-4 inline-block">
                    <Button>Start Shopping</Button>
                  </Link>
                </div>
              ) : (
                ordersPage.content.map((ord) => (
                  <Link
                    key={ord.id}
                    to={`/account/orders/${ord.orderNumber}`}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div>
                      <p className="font-mono-code text-xs font-semibold text-[var(--text-primary)]">
                        {ord.orderNumber}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {formatDate(ord.createdAt)} · {ord.itemCount} item(s) ·{' '}
                        {ord.paymentMethod}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <OrderStatusBadge status={ord.orderStatus} />
                      <span className="text-sm font-bold">
                        {formatINR(ord.totalAmount)}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
