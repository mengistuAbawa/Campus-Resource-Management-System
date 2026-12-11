\if :{?super_admin_name}
\else
\echo "Set psql variables super_admin_name, super_admin_email, and super_admin_password_hash."
\quit
\endif
\if :{?super_admin_email}
\else
\echo "Set psql variables super_admin_name, super_admin_email, and super_admin_password_hash."
\quit
\endif
\if :{?super_admin_password_hash}
\else
\echo "Set psql variables super_admin_name, super_admin_email, and super_admin_password_hash."
\quit
\endif

-- Supply a bcryptjs hash only. Prefer `npm run db:create-super-admin` to avoid
-- putting even the hash in a command line or shell history.
BEGIN;
SELECT pg_advisory_xact_lock(hashtext('crms_initial_super_admin'));
INSERT INTO users (full_name, email, password_hash, role_id, account_status)
SELECT :'super_admin_name', lower(:'super_admin_email'), :'super_admin_password_hash', r.id, 'APPROVED'
FROM roles r
WHERE r.code = 'super_admin'
  AND NOT EXISTS (
    SELECT 1 FROM users existing
    JOIN roles existing_role ON existing_role.id = existing.role_id
    WHERE existing_role.code = 'super_admin'
  )
ON CONFLICT (lower(email)) DO NOTHING;
COMMIT;