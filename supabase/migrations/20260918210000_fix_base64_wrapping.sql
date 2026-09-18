-- ---------------------------------------------------------------------------
-- Correction: base64 encoding wrapped, and broke every Daraja call
-- ---------------------------------------------------------------------------
--
-- Postgres `encode(..., 'base64')` follows the MIME convention and inserts a
-- newline every 76 characters. Both Daraja values are longer than that:
--
--   Basic auth  = base64(key:secret)                   -> 153 chars
--   Password    = base64(shortcode + passkey + stamp)  -> 113 chars
--
-- So the Authorization header carried a line break, which makes the request
-- malformed -- the http extension refused it outright with "Failed sending
-- HTTP request" -- and the STK password carried one too, which would have
-- produced invalid JSON in the push body.
--
-- The credentials were never wrong. `curl` with exactly the same key and
-- secret returned a token immediately.
--
-- Both are now stripped of newlines. `translate` rather than `replace` so a
-- carriage return cannot survive either.
-- ---------------------------------------------------------------------------

create or replace function mpesa_access_token()
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  cached   text;
  key      text;
  secret   text;
  basic    text;
  response extensions.http_response;
  body     jsonb;
begin
  select token into cached
    from mpesa_token_cache
   where id and expires_at > now() + interval '60 seconds';

  if cached is not null then
    return cached;
  end if;

  key := mpesa_secret('daraja_consumer_key');
  secret := mpesa_secret('daraja_consumer_secret');

  if key is null or secret is null or key = '' or secret = '' then
    raise exception 'M-Pesa is not configured yet. An administrator must add the Daraja credentials.'
      using errcode = '42501';
  end if;

  basic := translate(
    encode(convert_to(key || ':' || secret, 'utf8'), 'base64'),
    E'\n\r', '');

  select * into response
    from extensions.http((
      'GET',
      mpesa_host() || '/oauth/v1/generate?grant_type=client_credentials',
      array[extensions.http_header('Authorization', 'Basic ' || basic)],
      null,
      null
    )::extensions.http_request);

  if response.status <> 200 then
    raise exception 'M-Pesa rejected the credentials (HTTP %)', response.status
      using errcode = '42501';
  end if;

  body := response.content::jsonb;

  insert into mpesa_token_cache (id, token, expires_at)
  values (true, body ->> 'access_token',
          now() + ((body ->> 'expires_in')::integer || ' seconds')::interval)
  on conflict (id) do update
    set token = excluded.token, expires_at = excluded.expires_at;

  return body ->> 'access_token';
end;
$$;

create or replace function mpesa_password(p_timestamp text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  code    text;
  passkey text;
begin
  select c.shortcode into code from mpesa_config c where c.id;
  passkey := mpesa_secret('daraja_passkey');

  if passkey is null or passkey = '' then
    raise exception 'M-Pesa is not configured yet. An administrator must add the Daraja credentials.'
      using errcode = '42501';
  end if;

  return translate(
    encode(convert_to(code || passkey || p_timestamp, 'utf8'), 'base64'),
    E'\n\r', '');
end;
$$;
