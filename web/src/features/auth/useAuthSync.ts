import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { setCredentials } from '@/features/auth/authSlice';
import { cartApi } from '@/features/cart/cartApi';
import { clearGuestCart } from '@/features/cart/guestCartSlice';
import { clearGuestWishlist } from '@/features/wishlist/guestWishlistSlice';
import { wishlistApi } from '@/features/wishlist/wishlistApi';
import { queryClient } from '@/lib/queryClient';
import type { AuthResponse } from '@/types/api';

/**
 * Completes login/register/OAuth2 by storing credentials, merging any guest
 * cart & wishlist items into the authenticated account, and refreshing caches.
 */
export function useCompleteAuth() {
  const dispatch = useAppDispatch();
  const guestCartItems = useAppSelector((s) => s.guestCart.items);
  const guestWishlistIds = useAppSelector((s) => s.guestWishlist.productIds);

  return useCallback(
    async (auth: AuthResponse) => {
      dispatch(setCredentials({ accessToken: auth.accessToken, user: auth.user }));

      if (guestCartItems.length > 0) {
        try {
          const mergedCart = await cartApi.mergeCart(
            guestCartItems.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
            })),
          );
          queryClient.setQueryData(['cart'], mergedCart);
          dispatch(clearGuestCart());
        } catch {
          // Non-fatal: cart query will still refetch
        }
      }

      if (guestWishlistIds.length > 0) {
        try {
          const mergedWishlist = await wishlistApi.mergeWishlist(guestWishlistIds);
          queryClient.setQueryData(['wishlist'], mergedWishlist);
          dispatch(clearGuestWishlist());
        } catch {
          // Non-fatal
        }
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cart'] }),
        queryClient.invalidateQueries({ queryKey: ['wishlist'] }),
        queryClient.invalidateQueries({ queryKey: ['profile'] }),
      ]);
    },
    [dispatch, guestCartItems, guestWishlistIds],
  );
}
