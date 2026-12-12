# REST API and Security

## Overview

The Team Task Tracker backend provides 28 REST API endpoints
using Spring Boot, Spring Security and Supabase authentication.

## Technology Stack

- Java 21
- Spring Boot
- Spring Security
- Spring Data JPA
- PostgreSQL
- Supabase Auth
- Flyway
- Maven
- JUnit and Mockito

## Base URL

Local development: http://localhost:8081

API prefix: /api/v1

## Authentication

Protected endpoints require a Supabase access token.

    Authorization: Bearer <access_token>

The backend validates JWTs using Supabase JWKS.

- Signing algorithm: ES256
- Expected audience: authenticated
- Session management: Stateless
- User identity: JWT subject UUID
- CSRF protection: Disabled for the stateless REST API

Health endpoints are publicly accessible.
Other non-API routes are denied by default.

## Role-Based Access Control

Workspace membership determines access to protected resources.

Supported roles:

- OWNER
- ADMIN
- MEMBER
- VIEWER

Authorization rules are enforced in the service layer.
Users without the required membership or permissions are denied access.

## API Endpoints

### Profiles (2)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/v1/profiles/me | Get current profile |
| PUT | /api/v1/profiles/me | Update current profile |

### Workspaces (5)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/v1/workspaces | List accessible workspaces |
| POST | /api/v1/workspaces | Create workspace |
| GET | /api/v1/workspaces/{workspaceId} | Get workspace |
| PUT | /api/v1/workspaces/{workspaceId} | Update workspace |
| DELETE | /api/v1/workspaces/{workspaceId} | Delete workspace |

### Workspace Members (5)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/v1/workspaces/{workspaceId}/members | List members |
| POST | /api/v1/workspaces/{workspaceId}/members | Add member |
| GET | /api/v1/workspaces/{workspaceId}/members/{memberUserId} | Get member |
| PATCH | /api/v1/workspaces/{workspaceId}/members/{memberUserId}/role | Update role |
| DELETE | /api/v1/workspaces/{workspaceId}/members/{memberUserId} | Remove member |

### Projects (5)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/v1/workspaces/{workspaceId}/projects | List projects |
| POST | /api/v1/workspaces/{workspaceId}/projects | Create project |
| GET | /api/v1/projects/{projectId} | Get project |
| PUT | /api/v1/projects/{projectId} | Update project |
| DELETE | /api/v1/projects/{projectId} | Delete project |

### Board Columns (5)

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | /api/v1/columns | Create column |
| GET | /api/v1/projects/{projectId}/columns | List columns |
| GET | /api/v1/columns/{columnId} | Get column |
| PUT | /api/v1/columns/{columnId} | Update column |
| DELETE | /api/v1/projects/{projectId}/columns/{columnId} | Delete column |

### Tasks (6)

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | /api/v1/tasks | Create task |
| GET | /api/v1/tasks/{taskId} | Get task |
| PUT | /api/v1/tasks/{taskId} | Update or move task |
| GET | /api/v1/projects/{projectId}/tasks | List project tasks |
| GET | /api/v1/columns/{columnId}/tasks | List column tasks |
| DELETE | /api/v1/projects/{projectId}/tasks/{taskId} | Delete task |

## HTTP Status Codes

| Code | Meaning |
| --- | --- |
| 200 | Successful request |
| 201 | Resource created |
| 204 | Resource deleted |
| 400 | Invalid request |
| 401 | Missing or invalid authentication |
| 403 | Insufficient permissions |
| 404 | Resource not found |
| 409 | Resource conflict |
| 500 | Unexpected server error |

## CORS Configuration

Default frontend origin: http://localhost:4200

Allowed methods:

- GET
- POST
- PUT
- PATCH
- DELETE
- OPTIONS

Allowed headers:

- Authorization
- Content-Type
- Accept

The allowed origin is configurable through FRONTEND_URL.

## Environment Variables

| Variable | Purpose |
| --- | --- |
| DB_URL | PostgreSQL JDBC connection URL |
| DB_USERNAME | Database username |
| DB_PASSWORD | Database password |
| SUPABASE_URL | Supabase project URL |
| FRONTEND_URL | Allowed frontend origin |
| SERVER_PORT | Backend port, defaults to 8081 |
| RUN_DB_INTEGRATION | Enables database integration tests |
| TEST_DB_PORT | Local integration database port |

Credentials must not be committed to version control.

## Automated Testing

Verified on 2026-12-13.

| Result | Count |
| --- | ---: |
| Total tests | 242 |
| Passed | 242 |
| Failures | 0 |
| Errors | 0 |
| Skipped | 0 |

Phase 3 introduced 44 controller and security tests.

Testing includes:

- Service-layer business logic
- DTO validation
- Exception handling
- REST controller behavior
- Authentication requirements
- Invalid JWT rejection
- CORS restrictions
- Database constraints
- Transaction rollback
- Task and column ordering
- Workspace authorization
- Cascading deletion

Controller tests use mocked services and JWT decoding.
Database integration tests use a dedicated local PostgreSQL
database with transactional isolation.

Manual smoke testing also verified authentication using
a real Supabase access token.

## Regression Testing

Run from the backend directory:

    .\mvnw.cmd clean test

Load the required environment variables before execution.
For database integration tests, start the local PostgreSQL
test container and configure RUN_DB_INTEGRATION and TEST_DB_PORT.

## Current Status

Backend REST API and security implementation complete.
Full automated regression suite passed.

Next development stage: Angular frontend.
