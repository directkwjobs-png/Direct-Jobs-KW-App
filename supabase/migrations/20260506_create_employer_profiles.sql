create table if not exists public.employer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  company_name text not null,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.employer_profiles enable row level security;

drop policy if exists employer_self_access on public.employer_profiles;
create policy employer_self_access on public.employer_profiles
for all
using (auth.uid() = id)
with check (auth.uid() = id);
