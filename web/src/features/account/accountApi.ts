import { apiClient } from '@/lib/axios';
import type {
  AddressResponse,
  AddressType,
  CouponValidationResponse,
  Gender,
  OrderResponse,
  OrderSummaryResponse,
  PageResponse,
  PaymentMethod,
  UserProfileResponse,
} from '@/types/api';

export interface UpdateProfilePayload {
  fullName: string;
  phoneNumber?: string | null;
  dateOfBirth?: string | null;
  gender?: Gender | null;
}

export interface ChangePasswordPayload {
  currentPassword?: string;
  newPassword: string;
}

export interface AddressPayload {
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
  country?: string;
  addressType?: AddressType;
  isDefault?: boolean;
}

export interface PlaceOrderPayload {
  addressId: string;
  paymentMethod: PaymentMethod;
  couponCode?: string | null;
}

export const accountApi = {
  getProfile: async (): Promise<UserProfileResponse> => {
    const { data } = await apiClient.get<UserProfileResponse>('/users/me');
    return data;
  },
  updateProfile: async (
    payload: UpdateProfilePayload,
  ): Promise<UserProfileResponse> => {
    const { data } = await apiClient.put<UserProfileResponse>('/users/me', payload);
    return data;
  },
  uploadAvatar: async (file: File): Promise<UserProfileResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<UserProfileResponse>(
      '/users/me/avatar',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
  },
  changePassword: async (payload: ChangePasswordPayload): Promise<void> => {
    await apiClient.patch('/users/me/password', payload);
  },
  getAddresses: async (): Promise<AddressResponse[]> => {
    const { data } = await apiClient.get<AddressResponse[]>('/users/me/addresses');
    return data;
  },
  createAddress: async (payload: AddressPayload): Promise<AddressResponse> => {
    const { data } = await apiClient.post<AddressResponse>(
      '/users/me/addresses',
      payload,
    );
    return data;
  },
  updateAddress: async (
    addressId: string,
    payload: AddressPayload,
  ): Promise<AddressResponse> => {
    const { data } = await apiClient.put<AddressResponse>(
      `/users/me/addresses/${addressId}`,
      payload,
    );
    return data;
  },
  setDefaultAddress: async (addressId: string): Promise<AddressResponse> => {
    const { data } = await apiClient.patch<AddressResponse>(
      `/users/me/addresses/${addressId}/default`,
    );
    return data;
  },
  deleteAddress: async (addressId: string): Promise<void> => {
    await apiClient.delete(`/users/me/addresses/${addressId}`);
  },
  validateCoupon: async (
    code: string,
    orderSubtotal: number,
  ): Promise<CouponValidationResponse> => {
    const { data } = await apiClient.post<CouponValidationResponse>(
      '/coupons/validate',
      { code, orderSubtotal },
    );
    return data;
  },
  placeOrder: async (
    payload: PlaceOrderPayload,
    idempotencyKey?: string,
  ): Promise<OrderResponse> => {
    const { data } = await apiClient.post<OrderResponse>('/orders', payload, {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    });
    return data;
  },
  getOrders: async (
    page = 0,
    size = 10,
  ): Promise<PageResponse<OrderSummaryResponse>> => {
    const { data } = await apiClient.get<PageResponse<OrderSummaryResponse>>(
      '/orders',
      { params: { page, size } },
    );
    return data;
  },
  getOrderDetail: async (orderNumber: string): Promise<OrderResponse> => {
    const { data } = await apiClient.get<OrderResponse>(`/orders/${orderNumber}`);
    return data;
  },
  cancelOrder: async (
    orderNumber: string,
    reason?: string,
  ): Promise<OrderResponse> => {
    const { data } = await apiClient.post<OrderResponse>(
      `/orders/${orderNumber}/cancel`,
      reason ? { reason } : {},
    );
    return data;
  },
};
