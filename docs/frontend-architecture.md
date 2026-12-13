# Frontend Architecture

## Technology Stack

- Angular 22.3
- TypeScript 6
- RxJS 7.8
- Angular CDK 22.3
- Supabase JS 2.120
- SCSS
- Vitest

## Architecture

The frontend uses standalone Angular components and
feature-based organization with lazy-loaded routes.

## Directory Structure

- core/auth: Authentication and session management
- core/guards: Route protection
- core/interceptors: HTTP interceptors
- core/services: Central HTTP client and resource services
- core/models: TypeScript interfaces matching backend DTOs
- shared: Reusable UI components and utilities
- layouts: Authentication and application layouts
- features: Application pages and functionality
- environments: Application configuration
- styles: Global design system

## API Integration

The centralized ApiService communicates with Spring Boot.

Development API:
http://localhost:8081/api/v1

Resource services:

- ProfileService
- WorkspaceService
- WorkspaceMemberService
- ProjectService
- BoardColumnService
- TaskService

Together these services cover 28 REST endpoints.

## Authentication

Supabase Auth will provide authentication and access tokens.
Spring Boot will validate JWTs and enforce permissions.

Only public Supabase configuration belongs in frontend code.
Database credentials and service-role keys must never be exposed.

## Routing

The application defines 12 lazy-loaded page routes,
a default redirect and a wildcard fallback.

Authentication guards and application layouts will be
implemented in subsequent frontend stages.

## Testing

- Angular baseline tests
- 28 mocked HTTP endpoint tests
- TypeScript compilation
- Production build verification

Mocked HTTP tests do not replace full-stack integration tests.

## Next Stage

Phase 4.2: UI design system and application layout.
