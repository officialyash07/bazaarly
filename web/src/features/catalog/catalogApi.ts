import { apiClient } from '@/lib/axios';
import type {
  CategoryResponse,
  PageResponse,
  ProductDetailResponse,
  ProductSummaryResponse,
  ReviewResponse,
} from '@/types/api';

export interface ProductQueryParams {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStockOnly?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'rating' | 'discount';
  page?: number;
  size?: number;
}

export interface ReviewPayload {
  rating: number;
  title?: string;
  comment?: string;
}

export const catalogApi = {
  getCategories: async (): Promise<CategoryResponse[]> => {
    const { data } = await apiClient.get<CategoryResponse[]>('/categories');
    return data;
  },
  getCategoryBySlug: async (slug: string): Promise<CategoryResponse> => {
    const { data } = await apiClient.get<CategoryResponse>(`/categories/${slug}`);
    return data;
  },
  getProducts: async (
    params: ProductQueryParams,
  ): Promise<PageResponse<ProductSummaryResponse>> => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, v]) => v !== undefined && v !== '' && v !== null,
      ),
    );
    const { data } = await apiClient.get<PageResponse<ProductSummaryResponse>>(
      '/products',
      { params: cleanParams },
    );
    return data;
  },
  getProductBySlug: async (slug: string): Promise<ProductDetailResponse> => {
    const { data } = await apiClient.get<ProductDetailResponse>(`/products/${slug}`);
    return data;
  },
  getProductReviews: async (
    slug: string,
    page = 0,
    size = 10,
  ): Promise<PageResponse<ReviewResponse>> => {
    const { data } = await apiClient.get<PageResponse<ReviewResponse>>(
      `/products/${slug}/reviews`,
      { params: { page, size } },
    );
    return data;
  },
  createReview: async (
    productId: string,
    payload: ReviewPayload,
  ): Promise<ReviewResponse> => {
    const { data } = await apiClient.post<ReviewResponse>(
      `/products/${productId}/reviews`,
      payload,
    );
    return data;
  },
  updateReview: async (
    reviewId: string,
    payload: ReviewPayload,
  ): Promise<ReviewResponse> => {
    const { data } = await apiClient.put<ReviewResponse>(
      `/reviews/${reviewId}`,
      payload,
    );
    return data;
  },
  deleteReview: async (reviewId: string): Promise<void> => {
    await apiClient.delete(`/reviews/${reviewId}`);
  },
};
