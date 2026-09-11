-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
--
-- The governing rule of this file: a client may READ its own notifications and
-- mark them read. It may NOT create one, for anybody, ever.
--
-- There is no INSERT policy on `notifications` below, and that absence is the
-- feature. A notification is a trusted channel -- it says "Payment received",
-- "Ownership transferred", "Your animal was flagged" -- and a client that could
-- write one could phish any user in the county with a message the app renders
-- as if the system had sent it. Notifications are minted by SECURITY DEFINER
-- functions and by the service role, both of which bypass RLS by design.
--
-- The second rule: marking a notification read must not let the client rewrite
-- what the notification SAYS. An UPDATE policy restricts which rows are
-- writable, never which columns, so a column guard trigger does that part.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------

create table notifications (
  id                uuid primary key default gen_random_uuid(),
  profile_id        uuid not null references profiles (id) on delete cascade,

  notification_type notification_type not null,
  category          notification_category not null,

  -- Translation keys, not prose. The body is rendered on the device in the
  -- user's own language, so the same row reads correctly in English and
  -- Kiswahili -- which matters when half the users chose Kiswahili at sign-up.
  title_key         text not null check (length(trim(title_key)) > 0),
  body_key          text not null check (length(trim(body_key)) > 0),
  -- Interpolation values for those keys: animal codes, amounts, names.
  params            jsonb not null default '{}'::jsonb,

  -- In-app route to open when tapped, e.g. '/animal/COW-000001'.
  deep_link         text,

  read_at           timestamptz,
  created_at        timestamptz not null default now()
);

-- The inbox query: one person's notifications, newest first.
create index notifications_profile_created_idx
  on notifications (profile_id, created_at desc);

-- The badge query. Partial, because unread rows are a small and shrinking
-- fraction of the table and this is read on every dashboard render.
create index notifications_unread_idx
  on notifications (profile_id)
  where read_at is null;

-- ---------------------------------------------------------------------------
-- notification_preferences
-- ---------------------------------------------------------------------------

create table notification_preferences (
  profile_id uuid not null references profiles (id) on delete cascade,
  category   notification_category not null,
  channels   notification_channel[] not null default array['IN_APP']::notification_channel[],
  updated_at timestamptz not null default now(),

  primary key (profile_id, category)
);

create trigger notification_preferences_updated_at
  before update on notification_preferences
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- push_tokens
-- ---------------------------------------------------------------------------

create table push_tokens (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles (id) on delete cascade,
  token        text not null unique,
  platform     text not null check (platform in ('ios', 'android', 'web')),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index push_tokens_profile_idx on push_tokens (profile_id);

-- ---------------------------------------------------------------------------
-- Column guard
-- ---------------------------------------------------------------------------
--
-- Everything except read_at is immutable from the client side. Without this, a
-- user could UPDATE their own row and rewrite body_key or deep_link -- turning
-- a notification they legitimately own into a link to anywhere.
-- ---------------------------------------------------------------------------

create or replace function guard_notification_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Trusted server contexts (service_role, SECURITY DEFINER minting functions)
  -- legitimately write every column. Only constrain the two client roles.
  if coalesce(current_setting('role', true), 'none') not in ('authenticated', 'anon') then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.profile_id is distinct from old.profile_id
     or new.notification_type is distinct from old.notification_type
     or new.category is distinct from old.category
     or new.title_key is distinct from old.title_key
     or new.body_key is distinct from old.body_key
     or new.params is distinct from old.params
     or new.deep_link is distinct from old.deep_link
     or new.created_at is distinct from old.created_at
  then
    raise exception 'Only read_at may be changed on a notification'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger notifications_guard_columns
  before update on notifications
  for each row execute function guard_notification_columns();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table notifications enable row level security;
alter table notification_preferences enable row level security;
alter table push_tokens enable row level security;

-- Your own notifications, and nobody else's. Administrators are deliberately
-- NOT granted a read policy here: an inbox is personal correspondence, and
-- county oversight is served by the audit log, not by reading people's mail.
create policy "notifications: owner reads own"
  on notifications for select
  to authenticated
  using (profile_id = (select auth.uid()));

-- Marking read. The column guard above decides what may actually change.
create policy "notifications: owner updates own"
  on notifications for update
  to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

-- No INSERT policy and no DELETE policy, on purpose. See the header.

create policy "notification_preferences: owner reads own"
  on notification_preferences for select
  to authenticated
  using (profile_id = (select auth.uid()));

create policy "notification_preferences: owner writes own"
  on notification_preferences for insert
  to authenticated
  with check (profile_id = (select auth.uid()));

create policy "notification_preferences: owner updates own"
  on notification_preferences for update
  to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create policy "push_tokens: owner reads own"
  on push_tokens for select
  to authenticated
  using (profile_id = (select auth.uid()));

create policy "push_tokens: owner registers own"
  on push_tokens for insert
  to authenticated
  with check (profile_id = (select auth.uid()));

create policy "push_tokens: owner updates own"
  on push_tokens for update
  to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create policy "push_tokens: owner revokes own"
  on push_tokens for delete
  to authenticated
  using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Helpers the app calls
-- ---------------------------------------------------------------------------

/**
 * Mark every unread notification read, for the caller only.
 *
 * Written as a function so "mark all read" is one round trip rather than the
 * client fetching ids and sending them back. It is SECURITY INVOKER, so the
 * policies above still apply -- it cannot touch anyone else's rows even if
 * called with a forged argument, because it takes no argument.
 */
create or replace function mark_all_notifications_read()
returns integer
language sql
security invoker
set search_path = public, pg_temp
as $$
  with updated as (
    update notifications
       set read_at = now()
     where profile_id = (select auth.uid())
       and read_at is null
    returning 1
  )
  select count(*)::integer from updated;
$$;

/**
 * The caller's unread count.
 *
 * Exists so the dashboard badge is one cheap call rather than fetching rows
 * the header never renders.
 */
create or replace function unread_notification_count()
returns integer
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select count(*)::integer
    from notifications
   where profile_id = (select auth.uid())
     and read_at is null;
$$;

grant execute on function mark_all_notifications_read() to authenticated;
grant execute on function unread_notification_count() to authenticated;
