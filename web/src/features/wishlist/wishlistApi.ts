import { apiClient } from '@/lib/axios';
import type { CartResponse, WishlistItemResponse } from '@/types/api';

export const wishlistApi = {
  getWishlist: async (): Promise<WishlistItemResponse[]> => {
    const { data } = await apiClient.get<WishlistItemResponse[]>('/wishlist');
    return data;
  },
  addToWishlist: async (productId: string): Promise<WishlistItemResponse> => {
    const { data } = await apiClient.post<WishlistItemResponse>(
      `/wishlist/${productId}`,
    );
    return data;
  },
  removeFromWishlist: async (productId: string): Promise<void> => {
    await apiClient.delete(`/wishlist/${productId}`);
  },
  mergeWishlist: async (productIds: string[]): Promise<WishlistItemResponse[]> => {
    const { data } = await apiClient.post<WishlistItemResponse[]>(
      '/wishlist/merge',
      { productIds },
    );
    return data;
  },
  moveToCart: async (productId: string): Promise<CartResponse> => {
    const { data } = await apiClient.post<CartResponse>(
      `/wishlist/${productId}/move-to-cart`,
    );
    return data;
  },
};
