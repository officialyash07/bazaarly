import { apiClient } from '@/lib/axios';
import type {
  CategoryResponse,
  CouponResponse,
  DashboardSummaryResponse,
  DiscountType,
  OrderResponse,
  OrderStatus,
  OrderSummaryResponse,
  PageResponse,
  ProductDetailResponse,
  ProductImageDto,
  ProductSummaryResponse,
} from '@/types/api';

export interface AdminCategoryPayload {
  name: string;
  slug?: string;
  description?: string | null;
  isActive?: boolean;
}

export interface AdminProductPayload {
  categoryId: string;
  sku: string;
  title: string;
  slug?: string;
  brand?: string | null;
  description: string;
  price: number;
  discountedPercentage?: number;
  stockQuantity: number;
  lowStockThreshold?: number;
  isActive?: boolean;
}

export interface AdminCouponPayload {
  code: string;
  description?: string | null;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount?: number | null;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  validFrom: string;
  validUntil: string;
  isActive?: boolean;
}

export const adminApi = {
  getDashboard: async (): Promise<DashboardSummaryResponse> => {
    const { data } = await apiClient.get<DashboardSummaryResponse>(
      '/admin/dashboard',
    );
    return data;
  },
  getCategories: async (): Promise<CategoryResponse[]> => {
    const { data } = await apiClient.get<CategoryResponse[]>('/admin/categories');
    return data;
  },
  createCategory: async (
    payload: AdminCategoryPayload,
  ): Promise<CategoryResponse> => {
    const { data } = await apiClient.post<CategoryResponse>(
      '/admin/categories',
      payload,
    );
    return data;
  },
  updateCategory: async (
    categoryId: string,
    payload: AdminCategoryPayload,
  ): Promise<CategoryResponse> => {
    const { data } = await apiClient.put<CategoryResponse>(
      `/admin/categories/${categoryId}`,
      payload,
    );
    return data;
  },
  uploadCategoryImage: async (
    categoryId: string,
    file: File,
  ): Promise<CategoryResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<CategoryResponse>(
      `/admin/categories/${categoryId}/image`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
  },
  getProducts: async (params: {
    q?: string;
    category?: string;
    activeOnly?: boolean;
    sort?: string;
    page?: number;
    size?: number;
  }): Promise<PageResponse<ProductSummaryResponse>> => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
    );
    const { data } = await apiClient.get<PageResponse<ProductSummaryResponse>>(
      '/admin/products',
      { params: clean },
    );
    return data;
  },
  createProduct: async (
    payload: AdminProductPayload,
  ): Promise<ProductDetailResponse> => {
    const { data } = await apiClient.post<ProductDetailResponse>(
      '/admin/products',
      payload,
    );
    return data;
  },
  updateProduct: async (
    productId: string,
    payload: AdminProductPayload,
  ): Promise<ProductDetailResponse> => {
    const { data } = await apiClient.put<ProductDetailResponse>(
      `/admin/products/${productId}`,
      payload,
    );
    return data;
  },
  toggleProductStatus: async (
    productId: string,
    active: boolean,
  ): Promise<ProductDetailResponse> => {
    const { data } = await apiClient.patch<ProductDetailResponse>(
      `/admin/products/${productId}/status`,
      null,
      { params: { active } },
    );
    return data;
  },
  uploadProductThumbnail: async (
    productId: string,
    file: File,
  ): Promise<ProductDetailResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<ProductDetailResponse>(
      `/admin/products/${productId}/thumbnail`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
  },
  uploadProductGalleryImage: async (
    productId: string,
    file: File,
    isPrimary = false,
  ): Promise<ProductImageDto> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<ProductImageDto>(
      `/admin/products/${productId}/images`,
      formData,
      {
        params: { isPrimary },
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );
    return data;
  },
  deleteProductGalleryImage: async (
    productId: string,
    imageId: string,
  ): Promise<void> => {
    await apiClient.delete(`/admin/products/${productId}/images/${imageId}`);
  },
  getOrders: async (params: {
    status?: OrderStatus;
    page?: number;
    size?: number;
  }): Promise<PageResponse<OrderSummaryResponse>> => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined),
    );
    const { data } = await apiClient.get<PageResponse<OrderSummaryResponse>>(
      '/admin/orders',
      { params: clean },
    );
    return data;
  },
  getOrderDetail: async (orderNumber: string): Promise<OrderResponse> => {
    const { data } = await apiClient.get<OrderResponse>(
      `/admin/orders/${orderNumber}`,
    );
    return data;
  },
  updateOrderStatus: async (
    orderNumber: string,
    status: OrderStatus,
    reason?: string,
  ): Promise<OrderResponse> => {
    const { data } = await apiClient.patch<OrderResponse>(
      `/admin/orders/${orderNumber}/status`,
      { status, reason: reason || null },
    );
    return data;
  },
  getCoupons: async (
    page = 0,
    size = 20,
  ): Promise<PageResponse<CouponResponse>> => {
    const { data } = await apiClient.get<PageResponse<CouponResponse>>(
      '/admin/coupons',
      { params: { page, size } },
    );
    return data;
  },
  createCoupon: async (payload: AdminCouponPayload): Promise<CouponResponse> => {
    const { data } = await apiClient.post<CouponResponse>(
      '/admin/coupons',
      payload,
    );
    return data;
  },
  updateCoupon: async (
    couponId: string,
    payload: AdminCouponPayload,
  ): Promise<CouponResponse> => {
    const { data } = await apiClient.put<CouponResponse>(
      `/admin/coupons/${couponId}`,
      payload,
    );
    return data;
  },
  toggleCouponStatus: async (
    couponId: string,
    active: boolean,
  ): Promise<CouponResponse> => {
    const { data } = await apiClient.patch<CouponResponse>(
      `/admin/coupons/${couponId}/status`,
      null,
      { params: { active } },
    );
    return data;
  },
  deleteCoupon: async (couponId: string): Promise<void> => {
    await apiClient.delete(`/admin/coupons/${couponId}`);
  },
};
