-- Allow authenticated users to read push tokens so they can send peer-to-peer chat push notifications.
-- Expo push tokens are safe to be readable by authenticated users in this context.

CREATE POLICY "auth_read_push_tokens" 
ON push_tokens 
FOR SELECT 
TO authenticated 
USING (true);
