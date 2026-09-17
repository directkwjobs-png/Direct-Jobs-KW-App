-- Create app_governorates table
CREATE TABLE IF NOT EXISTS public.app_governorates (
    id SERIAL PRIMARY KEY,
    market_code VARCHAR(5) NOT NULL REFERENCES public.app_markets(market_code) ON DELETE CASCADE,
    name_en VARCHAR(100) NOT NULL,
    name_ar VARCHAR(100) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.app_governorates ENABLE ROW LEVEL SECURITY;

-- Allow read access to everyone
CREATE POLICY "Enable read access for all users on app_governorates"
    ON public.app_governorates FOR SELECT
    USING (true);

-- Alter app_applications to add governorate_id
ALTER TABLE public.app_applications
ADD COLUMN IF NOT EXISTS governorate_id INT REFERENCES public.app_governorates(id) ON DELETE SET NULL;

-- Insert Seed Data for GCC Markets (Safe Insert, only for existing markets)
INSERT INTO public.app_governorates (market_code, name_en, name_ar, sort_order)
SELECT v.market_code, v.name_en, v.name_ar, v.sort_order
FROM (
  VALUES
  ('KW', 'Capital', 'العاصمة', 1),
  ('KW', 'Hawalli', 'حولي', 2),
  ('KW', 'Al Farwaniyah', 'الفروانية', 3),
  ('KW', 'Al Ahmadi', 'الأحمدي', 4),
  ('KW', 'Jahra', 'الجهراء', 5),
  ('KW', 'Mubarak Al-Kabeer', 'مبارك الكبير', 6),

  ('SA', 'Riyadh', 'الرياض', 1),
  ('SA', 'Makkah', 'مكة المكرمة', 2),
  ('SA', 'Madinah', 'المدينة المنورة', 3),
  ('SA', 'Eastern Province', 'المنطقة الشرقية', 4),
  ('SA', 'Asir', 'عسير', 5),
  ('SA', 'Tabuk', 'تبوك', 6),
  ('SA', 'Hail', 'حائل', 7),
  ('SA', 'Northern Borders', 'الحدود الشمالية', 8),
  ('SA', 'Jizan', 'جازان', 9),
  ('SA', 'Najran', 'نجران', 10),
  ('SA', 'Al Bahah', 'الباحة', 11),
  ('SA', 'Al Jouf', 'الجوف', 12),
  ('SA', 'Qassim', 'القصيم', 13),

  ('AE', 'Abu Dhabi', 'أبو ظبي', 1),
  ('AE', 'Dubai', 'دبي', 2),
  ('AE', 'Sharjah', 'الشارقة', 3),
  ('AE', 'Ajman', 'عجمان', 4),
  ('AE', 'Umm Al Quwain', 'أم القيوين', 5),
  ('AE', 'Ras Al Khaimah', 'رأس الخيمة', 6),
  ('AE', 'Fujairah', 'الفجيرة', 7),

  ('QA', 'Doha', 'الدوحة', 1),
  ('QA', 'Al Rayyan', 'الريان', 2),
  ('QA', 'Al Wakra', 'الوكرة', 3),
  ('QA', 'Al Khor', 'الخور', 4),
  ('QA', 'Al Shamal', 'الشمال', 5),
  ('QA', 'Umm Salal', 'أم صلال', 6),
  ('QA', 'Al Daayen', 'الضعاين', 7),
  ('QA', 'Al Shahaniya', 'الشيحانية', 8),

  ('BH', 'Capital Governorate', 'محافظة العاصمة', 1),
  ('BH', 'Muharraq Governorate', 'محافظة المحرق', 2),
  ('BH', 'Northern Governorate', 'المحافظة الشمالية', 3),
  ('BH', 'Southern Governorate', 'المحافظة الجنوبية', 4),

  ('OM', 'Muscat', 'مسقط', 1),
  ('OM', 'Dhofar', 'ظفار', 2),
  ('OM', 'Musandam', 'مسندم', 3),
  ('OM', 'Al Buraimi', 'البريمي', 4),
  ('OM', 'Al Dakhiliyah', 'الداخلية', 5),
  ('OM', 'Al Batinah North', 'شمال الباطنة', 6),
  ('OM', 'Al Batinah South', 'جنوب الباطنة', 7),
  ('OM', 'Al Sharqiyah South', 'جنوب الشرقية', 8),
  ('OM', 'Al Sharqiyah North', 'شمال الشرقية', 9),
  ('OM', 'Al Dhahirah', 'الظاهرة', 10),
  ('OM', 'Al Wusta', 'الوسطى', 11)
) AS v(market_code, name_en, name_ar, sort_order)
WHERE EXISTS (
    SELECT 1 FROM public.app_markets m WHERE m.market_code = CAST(v.market_code AS VARCHAR)
);
