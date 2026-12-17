import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

const STORAGE_KEY = 'bazaarly_guest_wishlist';

function loadGuestWishlist(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGuestWishlist(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

interface GuestWishlistState {
  productIds: string[];
}

const initialState: GuestWishlistState = {
  productIds: loadGuestWishlist(),
};

const guestWishlistSlice = createSlice({
  name: 'guestWishlist',
  initialState,
  reducers: {
    toggleGuestWishlist(state, action: PayloadAction<string>) {
      const id = action.payload;
      if (state.productIds.includes(id)) {
        state.productIds = state.productIds.filter((x) => x !== id);
      } else {
        state.productIds.unshift(id);
      }
      saveGuestWishlist(state.productIds);
    },
    clearGuestWishlist(state) {
      state.productIds = [];
      saveGuestWishlist([]);
    },
  },
});

export const { toggleGuestWishlist, clearGuestWishlist } = guestWishlistSlice.actions;
export default guestWishlistSlice.reducer;
