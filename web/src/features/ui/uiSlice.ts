import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  type: ToastType;
}

interface UiState {
  cartDrawerOpen: boolean;
  mobileNavOpen: boolean;
  mobileFilterOpen: boolean;
  toasts: ToastItem[];
}

const initialState: UiState = {
  cartDrawerOpen: false,
  mobileNavOpen: false,
  mobileFilterOpen: false,
  toasts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setCartDrawerOpen(state, action: PayloadAction<boolean>) {
      state.cartDrawerOpen = action.payload;
    },
    setMobileNavOpen(state, action: PayloadAction<boolean>) {
      state.mobileNavOpen = action.payload;
    },
    setMobileFilterOpen(state, action: PayloadAction<boolean>) {
      state.mobileFilterOpen = action.payload;
    },
    pushToast(state, action: PayloadAction<Omit<ToastItem, 'id'>>) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      state.toasts.push({ id, ...action.payload });
      if (state.toasts.length > 4) {
        state.toasts.shift();
      }
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  setCartDrawerOpen,
  setMobileNavOpen,
  setMobileFilterOpen,
  pushToast,
  dismissToast,
} = uiSlice.actions;

export default uiSlice.reducer;
