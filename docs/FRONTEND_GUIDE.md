# Frontend Guide

> **Current Implementation Status:** The `web/` directory is currently empty (`Phase B` in `.gitignore`). No frontend framework, dependencies, components, routes, state stores, or API clients exist in the repository yet.

---

## Current Repository Hooks for Frontend Integration

| Setting / File | Value / Behavior | Location |
| --- | --- | --- |
| `FRONTEND_URL` | `http://localhost:5173` (standard Vite dev server origin) | `.env.example`, `application.yaml` (`app.frontend-url`), `AppProperties.java` (`frontendUrl`) |
| `.gitignore` (Phase B rules) | Ignores `node_modules/`, `dist/`, `npm-debug.log*` | `.gitignore` |
| Backend CORS | Not yet configured in `SecurityConfig.java` (`app.frontendUrl` is bound in `AppProperties` but not yet wired to a `CorsConfigurationSource`) | `backend/src/main/java/com/bazaarly/bazaarlybackend/config/SecurityConfig.java` |

---

## Component Hierarchy
*Not yet implemented — `web/` contains no source files.*

## Routing Structure
*Not yet implemented — `web/` contains no source files.*

## State Management Flow
*Not yet implemented — `web/` contains no source files.*

## API Integration Patterns
*Not yet implemented — `web/` contains no source files. When implemented, the backend serves REST endpoints on port `8080` (`server.port: 8080` in `application.yaml`) and exposes OpenAPI definitions at `/v3/api-docs`.*
