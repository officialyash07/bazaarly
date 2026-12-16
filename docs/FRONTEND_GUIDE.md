# Frontend Guide

> **Current Implementation Status:** The `web/` directory is currently empty (`Phase B` in `.gitignore`). No frontend framework, dependencies, components, routes, state stores, or API clients exist in the repository yet.

---

## Current Repository Hooks for Frontend Integration

| Setting / File | Value / Behavior | Location |
| --- | --- | --- |
| `FRONTEND_URL` | `http://localhost:5173` (standard Vite dev server origin) | `.env.example`, `application.yaml` (`app.frontend-url`), `AppProperties.java` (`frontendUrl`) |
| `.gitignore` (Phase B rules) | Ignores `node_modules/`, `dist/`, `npm-debug.log*` | `.gitignore` |
| Backend CORS | Configured in `SecurityConfig.corsConfigurationSource()`: allows `appProperties.frontendUrl()`, `allowCredentials: true`, methods `GET/POST/PUT/PATCH/DELETE/OPTIONS`, headers `Authorization`, `Content-Type`, `X-Client-Type`, `X-Requested-With`, exposed headers `RateLimit-Remaining`, `Retry-After` | `backend/src/main/java/com/bazaarly/bazaarlybackend/config/SecurityConfig.java` |
| OAuth2 Callback URL | `OAuth2SuccessHandler` redirects to `${FRONTEND_URL}/oauth2/callback#accessToken=<jwt>` after setting the `bazaarly_refresh_token` HttpOnly cookie | `backend/src/main/java/com/bazaarly/bazaarlybackend/security/OAuth2SuccessHandler.java` |

---

## Component Hierarchy
*Not yet implemented — `web/` contains no source files.*

## Routing Structure
*Not yet implemented — `web/` contains no source files.*

## State Management Flow
*Not yet implemented — `web/` contains no source files.*

## API Integration Patterns
*`web/` contains no frontend source files yet, but the backend authentication & CORS contract is active on port `8080` (`server.port: 8080`, OpenAPI spec at `/v3/api-docs`):*
- **Credentialed Cookie Refresh Flow:** `/api/v1/auth/register`, `/login`, `/refresh`, and Google OAuth2 set an `HttpOnly`, `SameSite=Strict` cookie (`bazaarly_refresh_token`, `Path=/api/v1/auth`). Browser clients must send `credentials: 'include'` (or Axios `withCredentials: true`) on `/api/v1/auth/*` requests.
- **Bearer Access Tokens:** Store `accessToken` in memory (not `localStorage`) and attach `Authorization: Bearer <accessToken>` on authenticated requests (such as `GET /api/v1/auth/me`, `/api/v1/users/me`, and `/api/v1/users/me/addresses`).
- **User Profile, Avatar & Password Flows:**
  - `GET /api/v1/users/me` returns `UserProfileResponse`, where `hashPassword` indicates whether the user already has a local password—omit `currentPassword` in `PATCH /api/v1/users/me/password` when `hashPassword` is `false` (Google OAuth2 accounts), and trigger a re-login/token refresh flow after password change since all active refresh tokens are revoked.
  - `POST /api/v1/users/me/avatar` expects `multipart/form-data` with field `file` (`image/jpeg`, `image/png`, `image/webp`, max `5 MB`); do not manually set a fixed `Content-Type` header so the browser supplies the multipart boundary.
- **Google OAuth2 Handoff:** Navigate to `/oauth2/authorization/google`; the frontend must implement `/oauth2/callback` to read `#accessToken=<jwt>` from `window.location.hash` and clear the fragment.
- **Error Handling:** Parse RFC `ProblemDetail` (`application/problem+json`) responses using `errorCode` (`VALIDATION_FAILED`, `INVALID_CREDENTIALS`, `RATE_LIMIT_EXCEEDED`, etc.) and `errors` for field-level validation messages.
- **CORS / Rate-Limit Header Note:** `RateLimitFilter` currently sets `X-Rate-Limit-Remaining`, whereas `SecurityConfig` exposes `RateLimit-Remaining` in CORS—browser JS will not see the remaining-token header cross-origin until those header names match.
