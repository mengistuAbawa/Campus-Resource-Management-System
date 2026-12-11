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

Registration fields: `fullName`, `email`, optional `phone`, optional `departmentId`, `password`, and `confirmPassword`. The role is always assigned by the server. `GET /departments/public` lists active departments for the registration form; it does not expose protected department-management endpoints.

Login accepts `email` and `password`. The JSON response returns `data.user` and `data.accessToken`; the refresh token is set only in the `crms_refresh` HttpOnly cookie.

Forgot password accepts `email`. Reset password accepts `token`, `password`, and `confirmPassword`. Passwords must be 12-128 characters with uppercase and lowercase letters, a number, and a symbol.

## Users

All paths require a Bearer access token.

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/users?search=&status=&role=&limit=&offset=` | Super Admin, Campus Admin | Search and filter user records within the Campus Admin's campus |
| GET | `/users/:id` | Self or administrator | Read a user profile |
| PUT | `/users/:id` | Self or administrator | Update profile; administrators may assign campus, department, or role. Campus Admins cannot assign administrator roles or change records outside their campus |
| PATCH | `/users/:id/status` | Super Admin, Campus Admin | Approve, reject, suspend, or reactivate another account within the Campus Admin's campus |

The profile update endpoint does not accept a role or email change. Status changes cannot be used to change the caller's own status.

## Campus structure and dashboards

All structure routes require a Bearer access token and the named granular permission. Data is further restricted to the caller's campus; Department Heads are restricted to their department. Super Admins can manage multiple campuses. Lists accept `page`, `limit` (maximum 100), `sortBy`, `sortOrder`, `search`, and applicable filters; responses include `data.pagination`.

| Method | Path | Permission | Description |
|---|---|---|---|
| GET/POST | `/campuses` | `campus.view` / `campus.create` | List or create campuses (creation is Super Admin only) |
| GET/PUT/PATCH/DELETE | `/campuses/:id` and `/campuses/:id/status` | `campus.view`, `campus.update`, `campus.delete` | Read/update a campus, change status, or delete an unused campus (Super Admin only) |
| GET | `/campuses/:id/structure` | `campus.view` | Return nested campus → buildings → floors → rooms |
| GET/POST | `/departments` | `department.view` / `department.create` | List or create departments |
| GET/PUT/PATCH/DELETE | `/departments/:id` and `/departments/:id/status` | `department.view`, `department.update`, `department.delete` | Read/update, assign department head, change status, or safely delete |
| GET | `/departments/:id/rooms` | `department.view`, `room.view` | List rooms for one department |
| GET/POST | `/buildings` | `building.view` / `building.create` | Search/filter buildings or create one within a campus |
| GET/PUT/PATCH/DELETE | `/buildings/:id` and `/buildings/:id/status` | `building.view`, `building.update`, `building.delete` | Read/update, change status, or delete an empty building |
| GET | `/buildings/:id/structure` | `building.view` | Return building → floors → rooms |
| GET/POST | `/buildings/:buildingId/floors` | `floor.view` / `floor.create` | List or add floors to a building |
| GET/PUT/DELETE | `/floors/:id` | `floor.view`, `floor.update`, `floor.delete` | Read/update or delete an empty floor |
| GET | `/rooms` | `room.view` | Search/filter rooms by campus, building, floor, department, type, availability, and status |
| POST | `/floors/:floorId/rooms` | `room.create` | Add a room to an active floor and building |
| GET/PUT/PATCH/DELETE | `/rooms/:id` and `/rooms/:id/status` | `room.view`, `room.update`, `room.delete` | Read/update, change status, or delete a room not referenced by another record |
| GET | `/dashboard/campus-overview` | `campus.view` | Live structure counts, capacity summaries, and chart series |

Building types: `academic`, `administration`, `library`, `laboratory`, `student_services`, `sports`, `residential`, `other`. Room types: `classroom`, `laboratory`, `office`, `meeting_room`, `conference_room`, `library`, `storage`, `auditorium`, `other`. Floor levels accept negative basement numbers and zero for ground. Room numbers are unique within each floor. Inactive campuses/buildings/floors cannot accept new child structures. Parent deletes return `409` while dependent records exist.

The Campus Admin role manages structures only within its assigned campus. A Department Head sees its department and shared (unassigned) structures; a Resource Manager can manage rooms in its assigned department. Campus assignments and non-admin role assignment are managed by administrators in User management.

## Approvals and departments

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/approvals/pending` | Super Admin, Campus Admin | List pending registration decisions |
| PATCH | `/approvals/:id/approve` | Super Admin, Campus Admin | Approve a pending user |
| PATCH | `/approvals/:id/reject` | Super Admin, Campus Admin | Reject a pending user; optional `{ "reason": "..." }` |
| GET | `/notifications` | Bearer access token | List the current user's most recent notifications |
| PATCH | `/notifications/:id/read` | Bearer access token | Mark one of the current user's notifications as read |

Approval decisions are transactional, audited, and cannot be made by the applicant.