# Phase 1 Requirements and Scope

Phase 1 establishes authentication, account approval, role enforcement, user administration, password recovery, and responsive dashboard foundations for eight roles: Super Admin, Campus Admin, Department Head, Resource Manager, Lecturer, Student, Maintenance Technician, and Security Officer.

## Implemented

- Registration defaults to Student and creates `PENDING` accounts.
- Approved-only login, duplicate-email prevention, password hashing, access JWTs, rotating HttpOnly refresh cookies, logout revocation, and password reset.
- Administrator approval/rejection, no self-approval, audit and notification records.
- Current-user, user directory, profile update, and account-status API endpoints.
- Protected client routes and role-specific dashboard routes.
- PostgreSQL schema, migrations, role/permission seeds, and one-time Super Admin setup.
- Responsive authentication and dashboard UI with loading, empty, and error states.

## Explicitly out of scope

Buildings, floors, rooms, resource inventory, booking, maintenance workflows, and a full notification center are later phases. The department endpoint is read-only and exists to support foundational registration data.