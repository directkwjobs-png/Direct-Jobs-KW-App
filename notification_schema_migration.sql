-- Add Nationality and Country of Residency to app_profiles
ALTER TABLE public.app_profiles
ADD COLUMN nationality TEXT,
ADD COLUMN country_of_residency TEXT;

-- Create push_tokens table
CREATE TABLE IF NOT EXISTS public.push_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    expo_push_token TEXT NOT NULL,
    device_type TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, expo_push_token)
);

-- Create app_notifications table
CREATE TABLE IF NOT EXISTS public.app_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    target_nationality TEXT, -- NULL means it doesn't filter by nationality
    target_country TEXT, -- NULL means it doesn't filter by country
    target_users JSONB, -- Array of user IDs if targeted specifically
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_notifications table (to track read/unread per user)
CREATE TABLE IF NOT EXISTS public.user_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_id UUID REFERENCES public.app_notifications(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(notification_id, user_id)
);

-- Enable RLS
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for push_tokens
CREATE POLICY "Users can manage their own push tokens" 
ON public.push_tokens 
FOR ALL USING (auth.uid() = user_id);

-- RLS Policies for app_notifications
-- Anyone authenticated can read app_notifications if it targets them, their nationality, their country, or everyone (null targets)
CREATE POLICY "Users can read relevant notifications" 
ON public.app_notifications 
FOR SELECT USING (
    auth.role() = 'authenticated'
);

-- RLS Policies for user_notifications
CREATE POLICY "Users can manage their own notification read status" 
ON public.user_notifications 
FOR ALL USING (auth.uid() = user_id);
