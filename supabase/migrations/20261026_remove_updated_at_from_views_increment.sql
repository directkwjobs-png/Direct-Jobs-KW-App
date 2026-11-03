-- Migration: 20261026_remove_updated_at_from_views_increment.sql
-- Description: Prevent view tracking from modifying updated_at (which corrupts candidate sorting)
-- and ensure view increments are atomic and run on every click.

create or replace function public.app_increment_application_views(p_application_id uuid)
returns bigint
language plpgsql
security definer
as $$
declare
  new_count bigint;
begin
  update public.app_applications
  set views_count = coalesce(views_count, 0) + 1
  where id = p_application_id
  returning views_count into new_count;

  return coalesce(new_count, 0);
end;
$$;
