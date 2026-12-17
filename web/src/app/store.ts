import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/authSlice';
import guestCartReducer from '@/features/cart/guestCartSlice';
import themeReducer from '@/features/theme/themeSlice';
import uiReducer from '@/features/ui/uiSlice';
import guestWishlistReducer from '@/features/wishlist/guestWishlistSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    theme: themeReducer,
    guestCart: guestCartReducer,
    guestWishlist: guestWishlistReducer,
    ui: uiReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
