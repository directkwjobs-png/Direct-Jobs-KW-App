-- Admin dashboard: read notification delivery stats and push token registry

CREATE POLICY "admin read all user_notifications"
ON public.user_notifications
FOR SELECT
USING (is_admin(auth.uid()));

CREATE POLICY "admin read all push_tokens"
ON public.push_tokens
FOR SELECT
USING (is_admin(auth.uid()));
