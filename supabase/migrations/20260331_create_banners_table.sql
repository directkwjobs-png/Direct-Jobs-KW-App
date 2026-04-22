-- Create banners table
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  image_url TEXT NOT NULL,
  link_url TEXT,
  position TEXT NOT NULL DEFAULT 'home', -- 'home', 'companies', 'applicants'
  active BOOLEAN DEFAULT true,
  sort_order INT DEFAULT 0
);

-- Enable RLS
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;

-- Allow public read
CREATE POLICY "Allow public read access to banners" ON public.banners
  FOR SELECT USING (active = true);
