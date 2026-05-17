# Localization Migration

```sql
-- Migration to add localized image fields to app_sectors
ALTER TABLE public.app_sectors
ADD COLUMN image_url_ar text,
ADD COLUMN image_bucket_ar text,
ADD COLUMN image_path_ar text,
ADD COLUMN image_url_en text,
ADD COLUMN image_bucket_en text,
ADD COLUMN image_path_en text;
```
