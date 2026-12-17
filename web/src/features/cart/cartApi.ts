import { apiClient } from '@/lib/axios';
import type { CartResponse } from '@/types/api';

export const cartApi = {
  getCart: async (): Promise<CartResponse> => {
    const { data } = await apiClient.get<CartResponse>('/cart');
    return data;
  },
  addItem: async (productId: string, quantity = 1): Promise<CartResponse> => {
    const { data } = await apiClient.post<CartResponse>('/cart/items', {
      productId,
      quantity,
    });
    return data;
  },
  updateItem: async (productId: string, quantity: number): Promise<CartResponse> => {
    const { data } = await apiClient.put<CartResponse>(
      `/cart/items/${productId}`,
      { quantity },
    );
    return data;
  },
  removeItem: async (productId: string): Promise<void> => {
    await apiClient.delete(`/cart/items/${productId}`);
  },
  clearCart: async (): Promise<void> => {
    await apiClient.delete('/cart');
  },
  mergeCart: async (
    items: Array<{ productId: string; quantity: number }>,
  ): Promise<CartResponse> => {
    const { data } = await apiClient.post<CartResponse>('/cart/merge', { items });
    return data;
  },
};
