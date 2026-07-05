-- ============================================================
-- CHAT FEATURE MIGRATION
-- Run this in: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Create app_chat_rooms table
-- Each room links one company to one applicant user (unique pair)
CREATE TABLE IF NOT EXISTS public.app_chat_rooms (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.app_companies(id) ON DELETE CASCADE,
    applicant_user_id uuid NOT NULL REFERENCES public.app_profiles(id) ON DELETE CASCADE,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    last_message_text text,
    last_message_at timestamp with time zone,
    CONSTRAINT unique_company_applicant UNIQUE (company_id, applicant_user_id)
);

-- 2. Create app_chat_messages table
CREATE TABLE IF NOT EXISTS public.app_chat_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id uuid NOT NULL REFERENCES public.app_chat_rooms(id) ON DELETE CASCADE,
    sender_user_id uuid NOT NULL REFERENCES public.app_profiles(id) ON DELETE SET NULL,
    message_text text,
    -- Array of attachment objects: [{url, name, type, size}]
    attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    is_read boolean NOT NULL DEFAULT false
);

-- 3. Enable Row Level Security
ALTER TABLE public.app_chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_chat_messages ENABLE ROW LEVEL SECURITY;

-- 4. RLS: app_chat_rooms
-- SELECT: either the applicant or a member of the linked company can see the room
CREATE POLICY select_chat_rooms ON public.app_chat_rooms
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = applicant_user_id OR
        EXISTS (
            SELECT 1 FROM public.app_company_members cm
            WHERE cm.company_id = app_chat_rooms.company_id
              AND cm.user_id = auth.uid()
        )
    );

-- INSERT: only company members can open a new chat room
CREATE POLICY insert_chat_rooms ON public.app_chat_rooms
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.app_company_members cm
            WHERE cm.company_id = app_chat_rooms.company_id
              AND cm.user_id = auth.uid()
        )
    );

-- UPDATE: both participants can update metadata (e.g., last_message_text)
CREATE POLICY update_chat_rooms ON public.app_chat_rooms
    FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = applicant_user_id OR
        EXISTS (
            SELECT 1 FROM public.app_company_members cm
            WHERE cm.company_id = app_chat_rooms.company_id
              AND cm.user_id = auth.uid()
        )
    );

-- 5. RLS: app_chat_messages
-- SELECT: users who belong to the room may read its messages
CREATE POLICY select_chat_messages ON public.app_chat_messages
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.app_chat_rooms r
            WHERE r.id = app_chat_messages.room_id
              AND (
                r.applicant_user_id = auth.uid() OR
                EXISTS (
                    SELECT 1 FROM public.app_company_members cm
                    WHERE cm.company_id = r.company_id AND cm.user_id = auth.uid()
                )
              )
        )
    );

-- INSERT: the sender must be themselves and must belong to the room
CREATE POLICY insert_chat_messages ON public.app_chat_messages
    FOR INSERT
    TO authenticated
    WITH CHECK (
        sender_user_id = auth.uid() AND
        EXISTS (
            SELECT 1 FROM public.app_chat_rooms r
            WHERE r.id = app_chat_messages.room_id
              AND (
                r.applicant_user_id = auth.uid() OR
                EXISTS (
                    SELECT 1 FROM public.app_company_members cm
                    WHERE cm.company_id = r.company_id AND cm.user_id = auth.uid()
                )
              )
        )
    );

-- 6. Index for performance
CREATE INDEX IF NOT EXISTS idx_chat_rooms_company ON public.app_chat_rooms(company_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_applicant ON public.app_chat_rooms(applicant_user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON public.app_chat_messages(room_id, created_at);

-- 7. Trigger: auto-update last_message on new message
CREATE OR REPLACE FUNCTION public.fn_update_chat_room_last_message()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.app_chat_rooms
  SET
    last_message_text = NEW.message_text,
    last_message_at = NEW.created_at,
    updated_at = NEW.created_at
  WHERE id = NEW.room_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_update_chat_room_last_message ON public.app_chat_messages;
CREATE TRIGGER trg_update_chat_room_last_message
AFTER INSERT ON public.app_chat_messages
FOR EACH ROW EXECUTE FUNCTION public.fn_update_chat_room_last_message();

-- 8. Enable Realtime for messages table
-- (app_chat_rooms is also added for room metadata updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.app_chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.app_chat_rooms;

-- ============================================================
-- STORAGE BUCKET (create via Dashboard or uncomment below)
-- Dashboard: Storage → New Bucket → "chat-attachments" (private)
-- ============================================================
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('chat-attachments', 'chat-attachments', false)
-- ON CONFLICT (id) DO NOTHING;

-- Storage RLS: authenticated users can upload/read their own chat attachments
-- (Run these after creating the bucket in the Dashboard)
-- CREATE POLICY "chat_upload" ON storage.objects FOR INSERT TO authenticated
--   WITH CHECK (bucket_id = 'chat-attachments');
-- CREATE POLICY "chat_read" ON storage.objects FOR SELECT TO authenticated
--   USING (bucket_id = 'chat-attachments');
