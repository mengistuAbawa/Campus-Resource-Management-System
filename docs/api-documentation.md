# API Documentation

Base URL: `http://localhost:5000/api/v1`

Success responses use `{ "success": true, "message": "...", "data": ... }`. Errors use `{ "success": false, "error": { "code": "...", "message": "...", "details": [] } }`. Validation errors return `400`; unauthenticated requests return `401`; forbidden actions return `403`; missing records return `404`; duplicate email returns `409`.

## Authentication

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Create a pending Student account |
| POST | `/auth/login` | Public, rate limited | Authenticate an approved account |
| POST | `/auth/logout` | Refresh cookie | Revoke the current refresh token |
| GET | `/auth/me` | Bearer access token | Return the current approved user |
| POST | `/auth/refresh` | Refresh cookie, rate limited | Rotate refresh token and return a new access token |
| POST | `/auth/forgot-password` | Public, rate limited | Send reset instructions without account enumeration |
| POST | `/auth/reset-password` | Public, rate limited | Consume reset token and set a new password |

Registration fields: `fullName`, `email`, optional `phone`, optional `departmentId`, `password`, and `confirmPassword`. The role is always assigned by the server.

Login accepts `email` and `password`. The JSON response returns `data.user` and `data.accessToken`; the refresh token is set only in the `crms_refresh` HttpOnly cookie.

Forgot password accepts `email`. Reset password accepts `token`, `password`, and `confirmPassword`. Passwords must be 12-128 characters with uppercase and lowercase letters, a number, and a symbol.

## Users

All paths require a Bearer access token.

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/users?search=&status=&limit=&offset=` | Super Admin, Campus Admin | Search and filter user records |
| GET | `/users/:id` | Self or administrator | Read a user profile |
| PUT | `/users/:id` | Self or administrator | Update full name and phone; administrators may update department |
| PATCH | `/users/:id/status` | Super Admin, Campus Admin | Approve, reject, or suspend another account |

The profile update endpoint does not accept a role or email change. Status changes cannot be used to change the caller's own status.

## Approvals and departments

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/approvals/pending` | Super Admin, Campus Admin | List pending registration decisions |
| PATCH | `/approvals/:id/approve` | Super Admin, Campus Admin | Approve a pending user |
| PATCH | `/approvals/:id/reject` | Super Admin, Campus Admin | Reject a pending user; optional `{ "reason": "..." }` |
| GET | `/departments` | Public | List active departments for registration |
| GET | `/notifications` | Bearer access token | List the current user's most recent notifications |
| PATCH | `/notifications/:id/read` | Bearer access token | Mark one of the current user's notifications as read |

Approval decisions are transactional, audited, and cannot be made by the applicant.