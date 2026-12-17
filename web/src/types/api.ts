export type UserRole = 'CUSTOMER' | 'ADMIN';
export type AuthProvider = 'LOCAL' | 'GOOGLE';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
export type AddressType = 'HOME' | 'WORK' | 'OTHER';
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
export type DiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT';
export type PaymentMethod = 'STRIPE' | 'COD';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface ProblemDetail {
  type?: string;
  title?: string;
  status: number;
  detail: string;
  instance?: string;
  errorCode?: string;
  errors?: Record<string, string>;
  timestamp?: string;
  retryAfterSeconds?: number;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface AuthUserDto {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  avatarUrl: string | null;
  authProvider: AuthProvider;
  role: UserRole;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: AuthUserDto;
}

export interface UserProfileResponse {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  dateOfBirth: string | null;
  gender: Gender | null;
  avatarUrl: string | null;
  authProvider: AuthProvider;
  role: UserRole;
  hashPassword: boolean;
  createdAt: string;
}

export interface AddressResponse {
  id: string;
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  addressType: AddressType;
  isDefault: boolean;
  updatedAt: string;
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
}

export interface CategoryResponse extends CategorySummary {
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ProductImageDto {
  id: string;
  imageUrl: string;
  displayOrder: number;
  isPrimary: boolean;
}

export interface ProductSummaryResponse {
  id: string;
  sku: string;
  title: string;
  slug: string;
  brand: string | null;
  price: number;
  discountedPercentage: number;
  discountedPrice: number;
  stockQuantity: number;
  stockStatus: StockStatus;
  thumbnailUrl: string | null;
  averageRating: number;
  reviewCount: number;
  isActive: boolean;
  category: CategorySummary;
}

export interface ProductDetailResponse extends ProductSummaryResponse {
  description: string;
  lowStockThreshold: number;
  images: ProductImageDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ReviewResponse {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string | null;
  comment: string | null;
  verifiedPurchase: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItemResponse {
  id: string;
  productId: string;
  sku: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  unitPrice: number;
  discountedPrice: number;
  quantity: number;
  lineTotal: number;
  availableStock: number;
  inStock: boolean;
}

export interface CartResponse {
  items: CartItemResponse[];
  totalItems: number;
  subtotal: number;
  hasStockIssues: boolean;
}

export interface WishlistItemResponse {
  id: string;
  productId: string;
  sku: string;
  title: string;
  slug: string;
  brand: string | null;
  price: number;
  discountedPercentage: number;
  discountedPrice: number;
  thumbnailUrl: string | null;
  inStock: boolean;
  isActive: boolean;
  addedAt: string;
}

export interface CouponValidationResponse {
  code: string;
  description: string | null;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  finalSubtotal: number;
}

export interface CouponResponse {
  id: string;
  code: string;
  description: string | null;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usedCount: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  createdAt: string;
}

export interface OrderItemResponse {
  id: string;
  productId: string;
  productTitleSnapshot: string;
  productImageSnapshot: string | null;
  quantity: number;
  unitPriceAtPurchase: number;
  lineTotal: number;
}

export interface ShippingAddressSnapshot {
  recipientName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  addressType: AddressType;
}

export interface OrderResponse {
  id: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentIntentId: string | null;
  clientSecret: string | null;
  subtotalAmount: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  couponCodeSnapshot: string | null;
  shippingAddressSnapshot: ShippingAddressSnapshot;
  cancellationReason: string | null;
  items: OrderItemResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderSummaryResponse {
  id: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
}

export interface TopSellingProductDto {
  productId: string;
  title: string;
  unitsSold: number;
  revenue: number;
}

export interface DashboardSummaryResponse {
  totalRevenue: number;
  totalOrders: number;
  orderCountsByStatus: Record<OrderStatus, number>;
  lowStockProducts: ProductSummaryResponse[];
  topSellingProducts: TopSellingProductDto[];
}
