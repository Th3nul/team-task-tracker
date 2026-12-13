# Frontend Authentication

## Implemented Features

- Supabase email and password authentication
- Registration and email confirmation handling
- Session persistence and automatic token refresh
- Protected routes and guest guards
- JWT interceptor for backend API requests
- Session initialization timeout and recovery
- Profile retrieval and editing
- Dynamic account information and logout
- Authentication error handling

## Security

Supabase manages authentication sessions.
Spring Boot validates JWTs and enforces authorization.
Frontend route guards do not replace backend security.

## Verification

- Frontend: 167 automated tests passed.
- Backend: 242 previously verified automated tests.
- Production build: successful.
- Login, session persistence, profile updates and logout
  manually verified.

## Known Limitations

- Session recovery requires a page reload.
- Password reset and MFA are not implemented.
- Mobile keyboard focus requires further verification.
- Production bundle optimization remains pending.
- Production email redirect configuration requires verification.
