# Database Design

PostgreSQL 13+ is supported. `database/schema.sql` represents the complete schema; `database/migrations/` is the incremental, tracked migration source used by `npm run db:migrate`.

## Tables

- `roles`, `permissions`, and `role_permissions`: normalized role-based access control. System role codes are stable identifiers.
- `campuses`: campus identity, location, coordinates, and active/inactive status.
- `departments`: centrally managed or campus-scoped departments, campus-scoped case-insensitive codes, and an optional assigned department head. Registration may optionally reference an active department.
- `users`: unique case-insensitive email, bcrypt password hash, role and optional campus/department foreign keys, profile JSON, and a constrained account status (`PENDING`, `APPROVED`, `REJECTED`, or `SUSPENDED`).
- `buildings`: campus-owned buildings, optional department ownership, type, location, floor count, and status.
- `floors`: building-owned floor levels with unique (including basement and ground) floor numbers per building.
- `rooms`: floor-owned rooms, optional department assignment, type, capacity, area, availability, and status. Room numbers are unique per floor.
- `account_approvals`: registration decision, requester, administrator, timestamp, and optional reason.
- `refresh_tokens`: HMAC-hashed rotating token records with expiry, revocation, and replacement linkage.
- `password_reset_tokens`: HMAC-hashed, expiring, single-use reset tokens.
- `notifications`: approval/status notices stored for the account.
- `audit_logs`: actor, action, entity, timestamp, and JSON metadata for sensitive operations.
- `schema_migrations`: filename ledger created by the migration runner.

Foreign keys define ownership and deletion behavior. Structure records use restrictive parent deletion; API deletes are rejected while dependent records exist. Email, campus/department codes, building codes, floor levels, room numbers, and common search/filter fields are indexed. Passwords and bearer tokens are never stored as plaintext. No central resources table existed in the Phase 1 migrations, so rooms are stored once in `rooms`.

## Migrations and seeds

Run from the `server` directory:

```cmd
npm run db:migrate
npm run db:seed
```

The migration runner applies non-empty SQL files in lexical order, in transactions, and records successfully applied filenames. Migration `012_create_campus_structure.sql` adds the campus hierarchy and campus-scoped department metadata. Role and permission seed files are safe to run more than once; campus-structure permissions are added in `database/seeds/permissions.sql`. The initial Super Admin is created separately with `npm run db:create-super-admin`; the password is hashed in Node and is not embedded in SQL or source control.