# Frontend Guide

> **Current Implementation Status:** The `web/` React 19 + TypeScript + Vite 8 application is implemented with a dual-theme editorial design system (`Warm Alabaster` Light Mode + `Obsidian Studio` Dark Mode), Redux Toolkit client/UI state, TanStack Query server state, React Router lazy-loaded routes, Axios single-flight refresh, and React Hook Form + Zod validation.

---

## Current Repository Hooks for Frontend Integration

| Setting / File | Value / Behavior | Location |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8080/api/v1` (Axios `baseURL`) | `web/.env.example`, `web/src/lib/axios.ts` |
| `FRONTEND_URL` | `http://localhost:5173` (standard Vite dev server origin) | `.env.example`, `application.yaml` (`app.frontend-url`), `AppProperties.java` (`frontendUrl`) |
| `.gitignore` (Phase B rules) | Ignores `node_modules/`, `dist/`, `npm-debug.log*` | `.gitignore` |
| Backend CORS | Configured in `SecurityConfig.corsConfigurationSource()`: allows `appProperties.frontendUrl()`, `allowCredentials: true`, methods `GET/POST/PUT/PATCH/DELETE/OPTIONS`, headers `Authorization`, `Content-Type`, `X-Client-Type`, `X-Requested-With`, `Idempotency-Key`, exposed headers `RateLimit-Remaining`, `Retry-After` | `backend/src/main/java/com/bazaarly/bazaarlybackend/config/SecurityConfig.java` |
| OAuth2 Callback URL | `OAuth2SuccessHandler` redirects to `${FRONTEND_URL}/oauth2/callback#accessToken=<jwt>` after setting the `bazaarly_refresh_token` HttpOnly cookie | `backend/src/main/java/com/bazaarly/bazaarlybackend/security/OAuth2SuccessHandler.java` |

---

## Component Hierarchy
- **Layout (`web/src/components/layout/`):** `StorefrontLayout` (sticky `Header`, `Outlet` wrapped in `ErrorBoundary`, `Footer` with live `/api/v1/coupons/active`, `CartDrawer`, throttled back-to-top button), `ProtectedRoute`, `AdminRoute`.
- **UI Primitives (`web/src/components/ui/`):** `Button`, `Badge` / `StockBadge` / `OrderStatusBadge`, `ProductCard` (with hover prefetch and `onError` fallback), `PasswordInput` (show/hide toggle), `PhoneInput` (searchable country & dial-code dropdown via `/api/v1/locations/countries`), `PriceRangeSlider` (dual-thumb range slider), `ThemeToggle`, `Skeleton`, `ToastContainer`, `ErrorBoundary`.
- **Custom Hooks (`web/src/hooks/`):** `useDebounce` (catalog search & price slider) and `useThrottle` / `useThrottledCallback` (scroll listeners and checkout submission protection).

## Routing Structure
All page modules are code-split via `React.lazy()` + `<Suspense>` in `web/src/App.tsx` (keeping `/admin` out of the storefront bundle):
- Public Storefront (`StorefrontLayout`): `/`, `/catalog` (URL-synced filters), `/products/:slug`, `/cart`, `/login`, `/register`, `/oauth2/callback`, `*` (`NotFoundPage`).
- Authenticated (`ProtectedRoute`): `/checkout`, `/account`, `/account/addresses`, `/account/wishlist`, `/account/orders`, `/account/orders/:orderNumber`.
- Admin (`AdminRoute`, requires `ROLE_ADMIN`): `/admin` (`AdminPage` — KPIs, low-stock alerts, products/categories CRUD + Cloudinary uploads, orders status transitions, coupons CRUD).

## State Management Flow
- **Redux Toolkit (`web/src/app/store.ts`):**
  - `authSlice`: in-memory `accessToken`, `user`, `isAuthenticated`, `isBootstrapping` (restored on startup via `POST /api/v1/auth/refresh`).
  - `themeSlice`: `light | dark | system` persisted in `localStorage` (`bazaarly_theme`) and paired with a pre-render script in `web/index.html` to prevent theme flash.
  - `guestCartSlice` & `guestWishlistSlice`: persisted in `localStorage` for unauthenticated visitors and merged atomically via `useCompleteAuth` (`POST /api/v1/cart/merge`, `POST /api/v1/wishlist/merge`) after login, registration, or Google OAuth2.
  - `uiSlice`: `cartDrawerOpen`, `mobileNavOpen`, `mobileFilterOpen`, `toasts`.
- **TanStack Query (`web/src/lib/queryClient.ts`):** Manages server state for categories, filtered products, product details, reviews, cart (`350ms` per-item debounced quantity sync + per-item `pendingProductIds` locks in `useCart`), wishlist (optimistic updates + per-item `pendingIds` locks in `useWishlist`), addresses, orders (`Idempotency-Key` header on `POST /api/v1/orders`), locations, and admin analytics.
- **Axios Client (`web/src/lib/axios.ts`):** `withCredentials: true`, `15s` timeout, single-flight `401` refresh queue, `429 Retry-After` parsing, and RFC 7807 `ProblemDetail` normalization.

## API Integration Patterns
*`web/` contains no frontend source files yet, but the backend authentication & CORS contract is active on port `8080` (`server.port: 8080`, OpenAPI spec at `/v3/api-docs`):*
- **Credentialed Cookie Refresh Flow:** `/api/v1/auth/register`, `/login`, `/refresh`, and Google OAuth2 set an `HttpOnly`, `SameSite=Strict` cookie (`bazaarly_refresh_token`, `Path=/api/v1/auth`). Browser clients must send `credentials: 'include'` (or Axios `withCredentials: true`) on `/api/v1/auth/*` requests.
- **Bearer Access Tokens:** Store `accessToken` in memory (not `localStorage`) and attach `Authorization: Bearer <accessToken>` on authenticated requests (such as `GET /api/v1/auth/me`, `/api/v1/users/me`, `/api/v1/users/me/addresses`, `/api/v1/cart/**`, `/api/v1/wishlist/**`, `POST /api/v1/coupons/validate`, `/api/v1/orders/**`, `/api/v1/reviews/**`, and `/api/v1/admin/**`).
- **Public & Admin Catalog Consumption:**
  - Public storefront queries (`GET /api/v1/categories`, `GET /api/v1/categories/{slug}`, `GET /api/v1/products`, `GET /api/v1/products/{slug}`, `GET /api/v1/products/{slug}/reviews`) require no auth token. Product search returns `PageResponse<ProductSummaryResponse>` (`page`, `size` clamped `1..50`, `sort` in `newest | price_asc | price_desc | rating | discount`) and computed `stockStatus` (`IN_STOCK | LOW_STOCK | OUT_OF_STOCK`).
  - Admin catalog mutations under `/api/v1/admin/categories/**` and `/api/v1/admin/products/**` require `ROLE_ADMIN` (`403 ACCESS_DENIED` for `CUSTOMER` accounts); category banner, product thumbnail, and product gallery (`max 8`) endpoints expect `multipart/form-data` with field `file` (`image/jpeg`, `image/png`, `image/webp`, max `5 MB`).
- **Cart, Wishlist & Guest-to-User Merge:**
  - Store guest cart (`[{ productId, quantity }]`) and guest wishlist (`[productId]`) locally, then call `POST /api/v1/cart/merge` and `POST /api/v1/wishlist/merge` immediately after login/registration. The server skips unavailable items and caps merged cart quantities at `min(availableStock, 50)`.
  - `CartResponse` exposes `hasStockIssues` and per-item `availableStock`/`inStock` flags for pre-checkout warnings; use `POST /api/v1/wishlist/{productId}/move-to-cart` to add `1` unit and remove the wishlist entry in one request.
- **Coupons, Checkout & Stripe Payment Flow:**
  - Validate promo codes for authenticated users via `POST /api/v1/coupons/validate` (`{ code, orderSubtotal }`) to preview `discountAmount` and `finalSubtotal`.
  - Submit orders via `POST /api/v1/orders` (`{ addressId, paymentMethod: "STRIPE" | "COD", couponCode? }`). For `STRIPE`, `OrderResponse` returns `orderStatus: "PENDING_PAYMENT"` and `clientSecret` to confirm via Stripe.js (`pi_dev_*` IDs are returned when backend `STRIPE_SECRET_KEY` is a placeholder); poll `GET /api/v1/orders/{orderNumber}` after confirmation until webhook updates `paymentStatus` to `"PAID"`.
  - Customers can cancel orders in `PENDING_PAYMENT`, `CONFIRMED`, or `PROCESSING` via `POST /api/v1/orders/{orderNumber}/cancel`.
- **Product Reviews & Admin Analytics:**
  - Authenticated users can create (`POST /api/v1/products/{productId}/reviews`), edit (`PUT /api/v1/reviews/{reviewId}`), and delete (`DELETE /api/v1/reviews/{reviewId}`) their own review (`rating: 1..5`); `verifiedPurchase` is derived server-side from `DELIVERED` orders.
  - Admin console views integrate `GET /api/v1/admin/dashboard` (revenue, `orderCountsByStatus`, `lowStockProducts`, `topSellingProducts`), `/api/v1/admin/orders/**`, and `/api/v1/admin/coupons/**`.
- **User Profile, Avatar & Password Flows:**
  - `GET /api/v1/users/me` returns `UserProfileResponse`, where `hashPassword` indicates whether the user already has a local password—omit `currentPassword` in `PATCH /api/v1/users/me/password` when `hashPassword` is `false` (Google OAuth2 accounts), and trigger a re-login/token refresh flow after password change since all active refresh tokens are revoked.
  - `POST /api/v1/users/me/avatar` expects `multipart/form-data` with field `file` (`image/jpeg`, `image/png`, `image/webp`, max `5 MB`); do not manually set a fixed `Content-Type` header so the browser supplies the multipart boundary.
- **Google OAuth2 Handoff:** Navigate to `/oauth2/authorization/google`; the frontend must implement `/oauth2/callback` to read `#accessToken=<jwt>` from `window.location.hash` and clear the fragment.
- **Error Handling:** Parse RFC `ProblemDetail` (`application/problem+json`) responses using `errorCode` (`VALIDATION_FAILED`, `INVALID_CREDENTIALS`, `RATE_LIMIT_EXCEEDED`, etc.) and `errors` for field-level validation messages.
- **CORS / Rate-Limit Header Note:** `RateLimitFilter` currently sets `X-Rate-Limit-Remaining`, whereas `SecurityConfig` exposes `RateLimit-Remaining` in CORS—browser JS will not see the remaining-token header cross-origin until those header names match.
