-- ---------------------------------------------------------------------------
-- Administration, and live updates
-- ---------------------------------------------------------------------------
--
-- Two unrelated things that share a migration only because both are small.
--
-- The administrative half is deliberately narrow. An administrator here can
-- suspend and restore an account and nothing else. In particular there is NO
-- approval gate on sign-in: a new user reaches their dashboard the moment they
-- register, and an administrator intervenes afterwards if there is a reason to.
-- Gating first use on a human review is how a county register ends up with
-- nobody in it.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Suspending and restoring an account
-- ---------------------------------------------------------------------------

/**
 * Change someone account status.
 *
 * An administrator cannot change their own, which is not politeness: an admin
 * who suspends themselves locks the last administrator out of the county
 * register, and there is no second door.
 *
 * The person is told. A user who finds the app refusing them without
 * explanation reports a bug; a user who was told they were suspended reports
 * to the office, which is the outcome the county wants.
 */
create or replace function set_account_status(
  p_profile_id uuid,
  p_status     account_status,
  p_reason     text default null
)
returns profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller  uuid := auth.uid();
  updated profiles;
begin
  if caller is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if not is_admin() then
    raise exception 'Only an administrator can change an account status'
      using errcode = '42501';
  end if;

  if p_profile_id = caller then
    raise exception 'You cannot change your own account status' using errcode = '42501';
  end if;

  update profiles
     set account_status = p_status
   where id = p_profile_id
  returning * into updated;

  if updated.id is null then
    raise exception 'No such user' using errcode = 'P0002';
  end if;

  insert into notifications (profile_id, notification_type, category, title_key, body_key, params, deep_link)
  values (p_profile_id, 'SYSTEM_ANNOUNCEMENT', 'ACCOUNT',
          'notification.ACCOUNT_STATUS.title', 'notification.ACCOUNT_STATUS.body',
          jsonb_build_object('status', p_status, 'reason', p_reason),
          '/profile');

  return updated;
end;
$$;

grant execute on function set_account_status(uuid, account_status, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Live updates
-- ---------------------------------------------------------------------------
--
-- Everything so far has been pull: a screen asks, gets an answer, and is stale
-- from that moment. That is why a vet had to know to refresh before a newly
-- registered animal appeared, and why a farmer could sit on a screen while an
-- offer they cared about arrived unseen.
--
-- Adding a table to `supabase_realtime` makes Postgres stream its changes to
-- subscribed clients. Row Level Security still applies to that stream -- a
-- subscriber receives only rows their policies would have let them SELECT --
-- so this publishes no more than the same client could already read. It is a
-- change in latency, not in exposure.
--
-- Guarded, because a publication rejects a table it already carries and this
-- migration must be safe to run against a project where some were added by
-- hand.
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'animals',
    'offers',
    'transactions',
    'notifications',
    'traceability_events',
    'processing_records',
    'meat_batches',
    'health_records'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- REPLICA IDENTITY FULL on the tables a client watches for changes rather than
-- for arrivals. The default identity puts only the primary key in an UPDATE
-- payload, which is enough to know a row changed but not enough to tell a
-- subscriber whether the change is one they are allowed to see -- so RLS on
-- the stream needs the whole old row.
alter table animals             replica identity full;
alter table offers              replica identity full;
alter table transactions        replica identity full;
alter table processing_records  replica identity full;
alter table meat_batches        replica identity full;
