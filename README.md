# Bazaarly

Bazaarly is a multi-category full-stack e-commerce platform structured as a monorepo with a Spring Boot REST API (`backend/`) and a React + TypeScript storefront & admin web application (`web/`).

> **Project Status:** Core backend domain APIs and the `web/` React + TypeScript frontend are implemented—covering infrastructure bootstrap, Flyway `V1__init_schema.sql`, JPA auditing/entities/repositories, global `ProblemDetail` exception handling, Bucket4j/Redis rate limiting, JWT + Google OAuth2 authentication (`AuthController`), Cloudinary media service (`CloudinaryService`), startup data seeding (`DataSeeder`), User Profile & Address Book (`UserController`, `UserAddressController`), Public & Admin Catalog (`CatalogController`, `AdminCatalogController`), Cart & Wishlist (`CartController`, `WishlistController`), Coupons (`CouponController`, `AdminCouponController`), Orders & Admin Analytics (`OrderController`, `AdminOrderController`, `AdminDashboardController`), Stripe PaymentIntents & Webhooks (`PaymentService`, `StripeWebhookController`), Product Reviews (`ReviewController`), Location/Pincode Proxy (`LocationController`), unit/security tests, and the dual-theme `web/` storefront, checkout, account, and admin console. Redis `@Cacheable` caching and Mailpit async email service remain pending.

---

## Tech Stack

### Backend (`backend/`)
| Layer | Technology | Version / Notes |
| --- | --- | --- |
| Language & Runtime | Java | 25 |
| Framework | Spring Boot | 4.2.0 (`spring-boot-starter-webmvc`) |
| Persistence & Migrations | Spring Data JPA, Hibernate, Flyway | `ddl-auto: validate`, `flyway-database-postgresql` |
| Database | PostgreSQL | 17 (`postgres:17-alpine`) |
| Caching & Rate Limiting | Spring Cache, Spring Data Redis, Bucket4j | Redis 7 (`redis:7-alpine`), Bucket4j `8.23.0` (Lettuce) |
| Security & Auth | Spring Security, OAuth2 Client, JJWT | Google OAuth2 + JWT (`jjwt 0.13.0`) |
| Media Storage | Cloudinary | `cloudinary-http5 2.6.0` |
| Payments | Stripe API (REST + Webhooks) | Spring `RestClient` PaymentIntents + HMAC-SHA256 webhook verification (with local dev fallback) |
| Transactional Email | Spring Mail + Mailpit | `axllent/mailpit:latest` (local SMTP) |
| API Documentation | SpringDoc OpenAPI | `3.0.1` (Swagger UI) |
| Build & Tooling | Maven Wrapper (`./mvnw`), Lombok | Validation, Actuator, JUnit 5 / Mockito / MockMvc (`maven.compiler.proc: full`) |

### Infrastructure (`docker-compose.yml`)
- **PostgreSQL 17** (`bazaarly-postgres`) — primary relational datastore
- **Redis 7** (`bazaarly-redis`) — AOF persistence enabled for caching & rate limiting
- **Mailpit** (`bazaarly-mailpit`) — local SMTP capture (`1025`) and web inbox (`8025`)

### Frontend (`web/`)
| Layer | Technology | Version / Notes |
| --- | --- | --- |
| Core & Build | React, TypeScript, Vite | React `19.3`, TypeScript `~7.0` (`strict`), Vite `8.4` |
| Styling | Tailwind CSS | `4.3` (`@tailwindcss/vite`) with Light/Dark CSS variables |
| Routing | React Router | `7.18` (lazy-loaded routes, `ProtectedRoute`, `AdminRoute`) |
| State & Data | Redux Toolkit, TanStack Query, Axios | Client/UI state + server cache, optimistic updates, single-flight refresh |
| Forms & Icons | React Hook Form, Zod, Lucide React | Schema-validated forms matching backend DTO rules |

---

## Local Setup

### Prerequisites
- Docker & Docker Compose
- Java 25 (or compatible JDK configured for Maven)

### 1. Environment Configuration
Copy the example environment file at the repository root and update secrets/credentials as needed:

```bash
cp .env.example .env
```

Key environment groups in `.env.example`:
- **PostgreSQL:** `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` (default `5431`)
- **Redis:** `REDIS_HOST`, `REDIS_PORT` (default `6379`)
- **Mailpit:** `MAIL_HOST`, `MAIL_PORT` (default `1025`)
- **JWT:** `JWT_SECRET` (256-bit / 32+ chars), `JWT_ACCESS_EXPIRATION_MS`, `JWT_REFRESH_EXPIRATION_MS`, `COOKIE_SECURE`
- **Third-Party:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `CLOUDINARY_*`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `COUNTRY_STATE_CITY_API_KEY`
- **Admin Seed & CORS:** `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`, `FRONTEND_URL`

### 2. Start Infrastructure Services
```bash
docker compose up -d
```

This starts PostgreSQL (`localhost:5431`), Redis (`localhost:6379`), and Mailpit SMTP (`localhost:1025`) / Web UI (`http://localhost:8025`).

### 3. Run the Backend API
Spring Boot automatically imports `.env` / `../.env` and runs Flyway migrations (`classpath:db/migration`) on startup:

```bash
cd backend
./mvnw spring-boot:run
```

Run tests with:
```bash
cd backend
./mvnw test
```

### 4. Run the Frontend (`web/`)
```bash
cd web
cp .env.example .env
npm install
npm run dev
```
The frontend dev server runs on `http://localhost:5173` and connects to `VITE_API_BASE_URL=http://localhost:8080/api/v1`.

### 5. Verify Local Endpoints
- **Actuator Health:** `http://localhost:8080/actuator/health`
- **Actuator Info:** `http://localhost:8080/actuator/info`
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **OpenAPI Spec:** `http://localhost:8080/v3/api-docs`
- **Mailpit Inbox:** `http://localhost:8025`

---

## Feature Progress Checklist

### Infrastructure & Database
- [x] Monorepo directory layout (`backend/`, `web/`, `.env.example`, `.gitignore`)
- [x] Docker Compose services with healthchecks (`postgres`, `redis`, `mailpit`)
- [x] Spring Boot 4.2.0 + Java 25 Maven project setup (`backend/pom.xml`)
- [x] Typed configuration properties (`AppProperties`) and environment loading (`application.yaml`)
- [x] Bootstrap `SecurityConfig` permitting Actuator & OpenAPI/Swagger endpoints
- [x] Flyway `V1__init_schema.sql` migration (12 core tables, UUID PKs, constraints, partial & GIN indexes)

### Backend Application Layers
- [x] JPA entities & Spring Data repositories matching V1 schema (`BaseCreatedEntity`, `BaseAuditableEntity`, 12 entities, 8 enums, 12 repositories, `JpaAuditingConfig`)
- [x] Global exception handling & standardized error DTOs (`ApiException`, `GlobalExceptionHandler` with RFC `ProblemDetail`)
- [x] Authentication & Authorization (JWT access/refresh rotation, Google OAuth2, `CUSTOMER`/`ADMIN` RBAC, `AuthController`)
- [x] Bucket4j + Redis distributed rate limiting filter (`RateLimitConfig`, `RateLimitFilter`)
- [ ] Redis domain caching (`@Cacheable` / `@CacheEvict` in catalog & domain services)
- [x] Cloudinary media upload integration (`CloudinaryConfig`, `CloudinaryService` with local placeholder fallback)
- [ ] Mailpit async email notifications (`spring.mail` configured; service/templates pending)
- [x] Startup data seeder (`DataSeeder` seeding admin/demo users, addresses, 5 categories, 12 products, and 2 coupons; `app.admin.*` env binding pending)
- [x] Domain API: Users & Addresses (`UserController`, `UserAddressController`, `UserService`)
- [x] Domain API: Categories & Products (`CatalogController`, `AdminCatalogController`, `CatalogService`, `ProductSpecification`)
- [x] Domain APIs: Cart & Wishlist (`CartController`, `WishlistController`), Coupons (`CouponController`, `AdminCouponController`), Orders & Admin Analytics (`OrderController`, `AdminOrderController`, `AdminDashboardController`), Stripe Payments (`PaymentService`, `StripeWebhookController`), and Reviews (`ReviewController`)

### Frontend (`web/`)
- [x] Frontend project initialization in `web/`
- [x] Storefront UI, auth flows, cart/checkout, and admin dashboard

---

## Documentation Index
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Reference](docs/API_REFERENCE.md)
- [Frontend Guide](docs/FRONTEND_GUIDE.md)
- [Changelog](docs/CHANGELOG.md)
