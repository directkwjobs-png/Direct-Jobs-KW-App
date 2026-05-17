-- Rate-limit tracking table used by edge functions that make server-to-server
-- auth calls (e.g. delete_account password verification).  Rows are keyed by
-- an opaque string (e.g. "delete_account:<user_id>") and timestamped so that
-- old rows can be pruned or ignored via window-based count queries.
-- Access is restricted to service-role only via RLS (no anon/user policies).

CREATE TABLE IF NOT EXISTS public.app_rate_limit_attempts (
  id         bigserial    PRIMARY KEY,
  key        text         NOT NULL,
  created_at timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS app_rate_limit_attempts_key_created_at_idx
  ON public.app_rate_limit_attempts (key, created_at);

ALTER TABLE public.app_rate_limit_attempts ENABLE ROW LEVEL SECURITY;

-- No policies = service role bypasses RLS; anon/authenticated roles are denied.
