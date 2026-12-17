import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface GuestCartItem {
  productId: string;
  title: string;
  slug: string;
  sku: string;
  thumbnailUrl: string | null;
  unitPrice: number;
  discountedPrice: number;
  availableStock: number;
  quantity: number;
}

const STORAGE_KEY = 'bazaarly_guest_cart';

function loadGuestCart(): GuestCartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items: GuestCartItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

interface GuestCartState {
  items: GuestCartItem[];
}

const initialState: GuestCartState = {
  items: loadGuestCart(),
};

const guestCartSlice = createSlice({
  name: 'guestCart',
  initialState,
  reducers: {
    addGuestCartItem(state, action: PayloadAction<GuestCartItem>) {
      const incoming = action.payload;
      const existing = state.items.find((i) => i.productId === incoming.productId);
      const maxAllowed = Math.min(incoming.availableStock || 50, 50);
      if (existing) {
        existing.quantity = Math.min(existing.quantity + incoming.quantity, maxAllowed);
      } else {
        state.items.push({
          ...incoming,
          quantity: Math.min(Math.max(1, incoming.quantity), maxAllowed),
        });
      }
      saveGuestCart(state.items);
    },
    updateGuestCartQuantity(
      state,
      action: PayloadAction<{ productId: string; quantity: number }>,
    ) {
      const item = state.items.find((i) => i.productId === action.payload.productId);
      if (item) {
        const maxAllowed = Math.min(item.availableStock || 50, 50);
        item.quantity = Math.min(Math.max(1, action.payload.quantity), maxAllowed);
        saveGuestCart(state.items);
      }
    },
    removeGuestCartItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter((i) => i.productId !== action.payload);
      saveGuestCart(state.items);
    },
    clearGuestCart(state) {
      state.items = [];
      saveGuestCart([]);
    },
  },
});

export const {
  addGuestCartItem,
  updateGuestCartQuantity,
  removeGuestCartItem,
  clearGuestCart,
} = guestCartSlice.actions;

export default guestCartSlice.reducer;
