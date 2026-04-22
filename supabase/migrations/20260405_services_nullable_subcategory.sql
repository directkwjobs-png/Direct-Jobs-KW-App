-- Standalone service categories: ads may omit subcategory when the category has no active subcategories.
alter table public.app_services
  alter column subcategory_id drop not null;

comment on column public.app_services.subcategory_id is
  'Optional when category has no active subcategories (standalone category listing).';
