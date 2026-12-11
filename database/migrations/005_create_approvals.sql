CREATE TABLE IF NOT EXISTS account_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  decision varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (decision IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid REFERENCES users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  reason varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_approvals_decision_fields CHECK (
    (decision = 'PENDING' AND decided_at IS NULL)
    OR (decision <> 'PENDING' AND decided_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS account_approvals_pending_idx
  ON account_approvals (requested_at) WHERE decision = 'PENDING';