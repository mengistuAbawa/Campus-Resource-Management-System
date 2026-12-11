# Database Design

PostgreSQL 13+ is supported. `database/schema.sql` represents the complete Phase 1 schema; `database/migrations/` is the incremental, tracked migration source used by `npm run db:migrate`.

## Tables

- `roles`, `permissions`, and `role_permissions`: normalized role-based access control. System role codes are stable identifiers.
- `departments`: foundational department records, with unique codes. Registration may optionally reference an active department.
- `users`: unique case-insensitive email, bcrypt password hash, role and optional department foreign keys, profile JSON, and a constrained account status (`PENDING`, `APPROVED`, `REJECTED`, or `SUSPENDED`).
- `account_approvals`: registration decision, requester, administrator, timestamp, and optional reason.
- `refresh_tokens`: HMAC-hashed rotating token records with expiry, revocation, and replacement linkage.
- `password_reset_tokens`: HMAC-hashed, expiring, single-use reset tokens.
- `notifications`: approval/status notices stored for the account.
- `audit_logs`: actor, action, entity, timestamp, and JSON metadata for sensitive operations.
- `schema_migrations`: filename ledger created by the migration runner.

Foreign keys define ownership and deletion behavior. Email, pending approval, user status, unread notification, and audit lookup indexes support common queries. Passwords and bearer tokens are never stored as plaintext.

## Migrations and seeds

Run from the `server` directory:

```cmd
npm run db:migrate
npm run db:seed
```

The migration runner applies non-empty SQL files in lexical order, in transactions, and records successfully applied filenames. Role and permission seed files are safe to run more than once. The initial Super Admin is created separately with `npm run db:create-super-admin`; the password is hashed in Node and is not embedded in SQL or source control.