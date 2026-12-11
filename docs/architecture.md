# Phase 1 Architecture

## Components

- `client/` is a React SPA. Authentication state is managed by `AuthProvider`; Axios owns the API base URL, access-token header, and single-flight refresh behavior. The access token is kept in memory only.
- `server/` is a CommonJS Express API. Routes validate requests, middleware verifies the current approved account and role, and services own database transactions and business rules.
- `database/` contains the PostgreSQL schema, ordered SQL migrations, and idempotent role and permission seeds.

The API is mounted at `/api/v1`. The client communicates with it using credentialed CORS requests. The server accepts requests only from `CLIENT_URL`.

## Authentication lifecycle

1. Registration validates input, normalizes email, hashes the password with bcryptjs, assigns the Student role on the server, and creates a pending approval record. The client cannot choose a privileged role.
2. An authorized administrator approves or rejects the pending request. The service updates the user and approval in one transaction, records an audit event, and creates a notification.
3. Login verifies the password and requires `APPROVED` status. The server returns a short-lived HS256 access JWT and sets a high-entropy refresh token in an HttpOnly cookie. Only an HMAC hash of the refresh token is persisted.
4. The client holds the access JWT in memory. When it expires, Axios calls `/auth/refresh`; the server consumes and replaces the refresh token transactionally. A refresh token cannot be reused.
5. Logout revokes the cookie's refresh token and clears the cookie. Password reset invalidates existing refresh sessions and consumes its one-use token.

Refresh cookies use `HttpOnly`, `SameSite`, `Secure` in production, and a narrow `/api/v1/auth` path. Browser localStorage is not used for credentials.

## Authorization

JWT verification alone does not grant access. For every protected request, `authMiddleware` reloads the account and checks that it is still approved. `requireRoles` limits administrative routes, while `requirePermission` provides permission-table-backed authorization for future endpoints. Role and permission definitions are seeded centrally.

## Error handling and security boundaries

- Controllers use parameterized SQL through `pg`; mutations requiring multiple writes use transactions.
- `express-validator` enforces server-side input rules. The client repeats the relevant form rules for fast feedback.
- Helmet, a restricted credentialed CORS origin, request-size limits, login/reset/refresh rate limits, and centralized error responses are configured in the app.
- Production startup requires JWT secrets of at least 32 characters and SMTP credentials. Development uses cryptographically random ephemeral JWT/HMAC secrets when values are not configured; sessions will not survive a process restart unless stable local secrets are supplied.
- Password reset requests do not reveal whether an email belongs to an account. Development writes the reset URL to the API console; production sends it through SMTP and never returns it in the API response.
- Passwords are SHA-256 pre-digested before bcryptjs hashing so bcrypt's 72-byte input boundary does not silently collapse long passwords.

## Phase boundary

Dashboards and account administration are functional foundations. Resource inventory, buildings, rooms, bookings, maintenance workflows, and notification delivery UI are outside Phase 1.