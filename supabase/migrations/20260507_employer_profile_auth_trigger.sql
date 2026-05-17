-- Check for existing triggers that might be causing the signup failure
select trigger_name, event_manipulation, action_timing, action_statement 
from information_schema.triggers 
where event_object_table = 'users' and event_object_schema = 'auth';

-- Remove any existing triggers on auth.users that might conflict
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_auth_user_created_create_employer_profile on auth.users;
drop trigger if exists handle_new_user on auth.users;
drop trigger if exists create_profile_trigger on auth.users;

-- Temporarily create a no-op trigger to test if triggers are the issue
create or replace function public.test_minimal_trigger()
returns trigger
language plpgsql
security definer
as $$
begin
  -- Do absolutely nothing - just return new to test if ANY trigger causes the failure
  return new;
end;
$$;

create trigger test_auth_trigger
after insert on auth.users
for each row
execute procedure public.test_minimal_trigger();
