import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { pushToast } from '@/features/ui/uiSlice';
import { toggleGuestWishlist } from '@/features/wishlist/guestWishlistSlice';
import { wishlistApi } from '@/features/wishlist/wishlistApi';
import { getErrorMessage } from '@/lib/format';
import type { WishlistItemResponse } from '@/types/api';

export function useWishlist() {
  const dispatch = useAppDispatch();
  const qc = useQueryClient();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const guestIds = useAppSelector((s) => s.guestWishlist.productIds);

  const wishlistQuery = useQuery({
    queryKey: ['wishlist'],
    queryFn: wishlistApi.getWishlist,
    enabled: isAuthenticated,
  });

  const wishlistedIds = isAuthenticated
    ? (wishlistQuery.data ?? []).map((w) => w.productId)
    : guestIds;

  const isWishlisted = (productId: string) => wishlistedIds.includes(productId);

  const toggleMutation = useMutation({
    mutationFn: async ({
      productId,
      currentlySaved,
    }: {
      productId: string;
      currentlySaved: boolean;
    }) => {
      if (currentlySaved) {
        await wishlistApi.removeFromWishlist(productId);
        return { action: 'removed' as const, productId };
      }
      const added = await wishlistApi.addToWishlist(productId);
      return { action: 'added' as const, added };
    },
    onMutate: async ({ productId, currentlySaved }) => {
      await qc.cancelQueries({ queryKey: ['wishlist'] });
      const previous = qc.getQueryData<WishlistItemResponse[]>(['wishlist']);
      if (previous && currentlySaved) {
        qc.setQueryData<WishlistItemResponse[]>(
          ['wishlist'],
          previous.filter((w) => w.productId !== productId),
        );
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(['wishlist'], ctx.previous);
      }
      dispatch(
        pushToast({
          title: 'Wishlist update failed',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['wishlist'] });
      dispatch(
        pushToast({
          title: res.action === 'added' ? 'Saved to wishlist' : 'Removed from wishlist',
          type: 'info',
        }),
      );
    },
  });

  const moveToCartMutation = useMutation({
    mutationFn: (productId: string) => wishlistApi.moveToCart(productId),
    onSuccess: (updatedCart) => {
      qc.setQueryData(['cart'], updatedCart);
      qc.invalidateQueries({ queryKey: ['wishlist'] });
      dispatch(pushToast({ title: 'Moved to bag', type: 'success' }));
    },
    onError: (err) => {
      dispatch(
        pushToast({
          title: 'Could not move to bag',
          description: getErrorMessage(err),
          type: 'error',
        }),
      );
    },
  });

  const toggle = (productId: string) => {
    const currentlySaved = isWishlisted(productId);
    if (isAuthenticated) {
      toggleMutation.mutate({ productId, currentlySaved });
    } else {
      dispatch(toggleGuestWishlist(productId));
      dispatch(
        pushToast({
          title: currentlySaved ? 'Removed from wishlist' : 'Saved to wishlist',
          type: 'info',
        }),
      );
    }
  };

  return {
    items: wishlistQuery.data ?? [],
    wishlistedIds,
    count: wishlistedIds.length,
    isLoading: isAuthenticated && wishlistQuery.isLoading,
    isWishlisted,
    toggle,
    moveToCart: (productId: string) => moveToCartMutation.mutate(productId),
    isMovingToCart: moveToCartMutation.isPending,
  };
}
