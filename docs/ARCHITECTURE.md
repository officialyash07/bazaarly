# Architecture Overview

This document describes the current system architecture, module layout, configuration design, security posture, and planned integration points of Bazaarly based on the implemented codebase.

---

## 1. System Design

Bazaarly is organized as a two-part monorepo backed by containerized stateful infrastructure:

```text
+-------------------+        HTTP/REST (planned)        +-----------------------------------+
|  Frontend (web/)  | --------------------------------> |   Spring Boot Backend (port 8080) |
|  [Not yet built]  |    CORS: FRONTEND_URL (:5173)     |   Java 25 / Spring Boot 4.2.0     |
+-------------------+                                   +-----------------------------------+
                                                          |        |          |          |
                          +-------------------------------+        |          |          +-----------------------+
                          v                                        v          v                                  v
            +---------------------------+              +---------------+  +---------------+      +------------------------------+
            | PostgreSQL 17 (:5431)     |              | Redis 7       |  | Mailpit       |      | External Services            |
            | Flyway + JPA (validate)   |              | (:6379, AOF)  |  | (:1025 SMTP)  |      | Google OAuth2, Cloudinary,   |
            | 12 tables in V1 migration |              | Cache/Buckets |  | (:8025 Web)   |      | Stripe (configured/planned)  |
            +---------------------------+              +---------------+  +---------------+      +------------------------------+
```

### Runtime Characteristics (`BackendApplication.java` & `application.yaml`)
- **Application Entrypoint:** `com.bazaarly.bazaarlybackend.BackendApplication` enables:
  - `@ConfigurationPropertiesScan` (binds `AppProperties` to `app.*`)
  - `@EnableCaching` (backed by `spring.cache.type: redis`)
  - `@EnableAsync` (intended for non-blocking tasks such as transactional email dispatch)
- **Persistence Strategy:**
  - `spring.jpa.open-in-view: false` (prevents lazy loading in the web layer)
  - `spring.jpa.hibernate.ddl-auto: validate` (Hibernate validates entities strictly against Flyway-managed tables)
  - `spring.jpa.properties.hibernate.jdbc.time_zone: UTC`
  - `JpaAuditingConfig` (`@EnableJpaAuditing`) populates `@CreatedDate` (`createdAt`) and `@LastModifiedDate` (`updatedAt`) on auditing base superclasses
  - HikariCP connection pool (`maximum-pool-size: 20`, `minimum-idle: 5`)
- **Multipart Upload Limits:** `max-file-size: 5MB`, `max-request-size: 10MB`

---

## 2. Folder Structure

```text
bazaarly/
├── .env.example                                # Template for local env variables
├── .gitignore                                  # Ignores target/, .env, IDE files, node_modules/, dist/
├── docker-compose.yml                          # PostgreSQL 17, Redis 7, Mailpit containers
└── backend/
    ├── pom.xml                                 # Maven dependencies & Spring Boot 4.2.0 parent
    ├── mvnw / mvnw.cmd                         # Maven wrapper scripts
    └── src/
        ├── main/
        │   ├── java/com/bazaarly/bazaarlybackend/
        │   │   ├── BackendApplication.java     # Main entrypoint (@EnableCaching, @EnableAsync)
        │   │   ├── config/
        │   │   │   ├── AppProperties.java      # Typed config record for app.jwt/cloudinary/admin/frontendUrl
        │   │   │   ├── JpaAuditingConfig.java  # @EnableJpaAuditing for UTC Instant timestamps
        │   │   │   └── SecurityConfig.java     # Bootstrap SecurityFilterChain
        │   │   ├── controllers/                # [Scaffolded] REST controllers
        │   │   ├── dto/
        │   │   │   ├── request/                # [Scaffolded] Inbound request DTOs
        │   │   │   └── response/               # [Scaffolded] Outbound response DTOs
        │   │   ├── entities/                   # JPA mapped superclasses & 12 domain entities
        │   │   │   └── enums/                  # 8 domain enums (UserRole, OrderStatus, etc.)
        │   │   ├── exceptions/                 # [Scaffolded] Custom exceptions & global handler
        │   │   ├── mappers/                    # [Scaffolded] Entity <-> DTO mappers
        │   │   ├── repositories/               # 12 Spring Data JPA repositories (+ Specification & FTS)
        │   │   ├── security/                   # [Scaffolded] JWT/OAuth2 security components
        │   │   ├── seed/                       # [Scaffolded] Startup data seeders
        │   │   └── services/
        │   │       ├── dummy/                  # [Scaffolded] Stub/dummy service implementations
        │   │       └── impl/                   # [Scaffolded] Production service implementations
        │   └── resources/
        │       ├── application.yaml            # Main Spring configuration
        │       └── db/migration/
        │           └── V1__init_schema.sql     # Initial PostgreSQL schema (12 tables)
        └── test/java/com/bazaarly/bazaarlybackend/
            └── BackendApplicationTests.java    # Basic @SpringBootTest context-load test
└── web/                                        # [Empty] Planned frontend workspace
```

---

## 3. Authentication & Authorization Flow

### Current Implementation (`SecurityConfig.java`)
At this bootstrap stage, `SecurityConfig.bootstrapSecurityFilterChain(HttpSecurity)` defines a minimal filter chain:
- **CSRF:** Disabled (`AbstractHttpConfigurer::disable`).
- **Public Endpoints:**
  - `/actuator/health`
  - `/actuator/info`
  - `/v3/api-docs/**`
  - `/swagger-ui/**`
  - `/swagger-ui.html`
- **All Other Requests:** Require authentication (`.anyRequest().authenticated()`).

### Configured / Schema-Ready Auth Foundations (Pending Implementation)
The database schema (`V1__init_schema.sql`), `application.yaml`, `AppProperties`, and `pom.xml` prepare for a hybrid authentication model:
1. **Local Email/Password & Google OAuth2 (`users` table):**
   - `auth_provider` constrained to `'LOCAL'` or `'GOOGLE'` (`provider_id` nullable for local accounts; `password_hash` nullable for OAuth2 accounts).
   - `spring.security.oauth2.client.registration.google` is configured with `email` and `profile` scopes via `${GOOGLE_CLIENT_ID}` and `${GOOGLE_CLIENT_SECRET}`.
2. **Stateless JWT + Refresh Token Rotation (`refresh_tokens` table & `AppProperties.Jwt`):**
   - `jjwt` (`0.13.0`) dependencies are included.
   - `AppProperties.Jwt` binds `secret`, `accessExpirationMs` (`900000` / 15 min in `.env.example`), `refreshExpirationMs` (`604800000` / 7 days in `.env.example`), and `cookieSecure`.
   - `refresh_tokens` stores hashed tokens (`token_hash`), `device_info`, `expires_at`, and `revoked` flag for multi-device session tracking and revocation.
3. **Role-Based Access Control (RBAC):**
   - `users.role` is constrained to `'CUSTOMER'` (default) or `'ADMIN'`.
   - `AppProperties.Admin` binds `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_FULL_NAME` for initial super-admin seeding (seeder class not yet implemented).

> **Note:** JWT authentication filters, `AuthenticationManager`/`PasswordEncoder` beans, OAuth2 success handlers, CORS configuration for `app.frontend-url`, and stateless `SessionCreationPolicy` are not yet implemented in `SecurityConfig.java`.

---

## 4. Third-Party Integrations & Infrastructure

| Integration | Purpose | Current State | Configuration Location |
| --- | --- | --- | --- |
| **Google OAuth2** | Social sign-in (`email`, `profile`) | Client registration declared in YAML; security handlers pending | `application.yaml` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) |
| **Cloudinary** | Product, category, and user avatar image storage (`cloudinary-http5 2.6.0`) | Dependency & `AppProperties.Cloudinary` wired; service implementation pending. Schema stores both `*_url` and `*_public_id`. | `AppProperties.java` / `application.yaml` (`CLOUDINARY_*`) |
| **Stripe** | Card/online payment gateway (`STRIPE` payment method in `orders` table) | Placeholders (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) exist in `.env.example`, and `orders.payment_intent_id` exists in SQL; **no Stripe Maven dependency, YAML binding, or webhook code exists yet**. | `.env.example` |
| **Redis + Bucket4j** | Distributed response caching & token-bucket rate limiting (`bucket4j_jdk17-lettuce`) | Redis container & Spring Cache (`type: redis`) configured; `@Cacheable` usage and Bucket4j rate-limiter filters pending. | `docker-compose.yml`, `application.yaml`, `pom.xml` |
| **Mailpit (SMTP)** | Local email testing for async transactional notifications | Container (`1025`/`8025`) & `spring.mail` configured; mail templates/services pending. | `docker-compose.yml`, `application.yaml` |
