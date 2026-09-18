-- ---------------------------------------------------------------------------
-- A notification does not outlive the animal it is about
-- ---------------------------------------------------------------------------
--
-- Notifications name an animal in their params -- "an offer on COW-000013" --
-- but nothing tied them to the row. Delete the animal and the notification
-- stayed, so an inbox filled with messages about livestock that does not
-- exist. Every one of them reads as real, which is the same fault the invented
-- dashboards had: a record that cannot be told apart from a true one.
--
-- This happened because test runs remove the animals they create and had no
-- reason to know notifications were left behind. That is exactly the kind of
-- thing that should not depend on remembering.
--
-- A trigger rather than a foreign key: the link lives in jsonb, and adding a
-- real column would mean editing all seven functions that mint notifications
-- and hoping none is missed later. The trigger holds whatever they write.
-- ---------------------------------------------------------------------------

create or replace function clear_animal_notifications()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from notifications
   where params ->> 'code' = old.code;

  return old;
end;
$$;

create trigger animals_clear_notifications
  before delete on animals
  for each row execute function clear_animal_notifications();

-- ---------------------------------------------------------------------------
-- A view for finding the ones already stranded
-- ---------------------------------------------------------------------------
--
-- Read-only, and deliberately does not delete anything. Whether to remove
-- somebody's inbox is not a migration's decision.
-- ---------------------------------------------------------------------------

create or replace view orphaned_notifications
with (security_invoker = on)
as
select
  n.id,
  n.profile_id,
  n.notification_type,
  n.params ->> 'code' as animal_code,
  n.created_at
from notifications n
where n.params ->> 'code' is not null
  and not exists (select 1 from animals a where a.code = n.params ->> 'code');

grant select on orphaned_notifications to authenticated;
