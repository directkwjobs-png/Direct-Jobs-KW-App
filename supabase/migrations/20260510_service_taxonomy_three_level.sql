-- Introduce 3-level service taxonomy:
-- root (app_service_categories) -> parent (app_service_subcategories) -> child (app_service_child_categories)

create table if not exists public.app_service_child_categories (
  id uuid primary key default gen_random_uuid(),
  subcategory_id uuid not null references public.app_service_subcategories(id) on delete cascade,
  slug text not null,
  name_ar text not null,
  name_en text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  unique (subcategory_id, slug)
);

alter table public.app_services
  add column if not exists child_category_id uuid references public.app_service_child_categories(id) on delete set null;

create index if not exists idx_app_service_child_categories_subcategory_sort
  on public.app_service_child_categories(subcategory_id, is_active, sort_order);

create index if not exists idx_app_services_child_category_id
  on public.app_services(child_category_id);

alter table public.app_service_child_categories enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'app_service_child_categories'
      and policyname = 'Enable management for all users'
  ) then
    create policy "Enable management for all users"
      on public.app_service_child_categories
      for all
      to public
      using (true)
      with check (true);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'app_service_child_categories'
      and policyname = 'Enable read access for all users'
  ) then
    create policy "Enable read access for all users"
      on public.app_service_child_categories
      for select
      to public
      using (true);
  end if;
end $$;

comment on table public.app_service_child_categories is
  'Third-level actionable services under service discipline (subcategory).';

comment on column public.app_services.category_id is
  'Root category (Industry Vertical).';

comment on column public.app_services.subcategory_id is
  'Parent category (Service Discipline).';

comment on column public.app_services.child_category_id is
  'Child category (Actionable Service).';
