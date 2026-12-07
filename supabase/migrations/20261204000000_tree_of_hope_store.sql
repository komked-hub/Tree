begin;

create schema tree_of_hope_private;
revoke all on schema tree_of_hope_private from public, anon, authenticated;
grant usage on schema tree_of_hope_private to service_role;

create table tree_of_hope_private.records (
  key text primary key,
  value jsonb not null,
  version uuid not null default gen_random_uuid(),
  expires_at timestamptz
);

alter table tree_of_hope_private.records enable row level security;
revoke all on table tree_of_hope_private.records from public, anon, authenticated;
grant select, insert, update, delete on table tree_of_hope_private.records to service_role;

create index tree_of_hope_records_expiry on tree_of_hope_private.records (expires_at)
  where expires_at is not null;

create function public.tree_of_hope_read(record_key text)
returns table (value jsonb, version uuid)
language sql stable security invoker
set search_path = ''
as $$
  select stored.value, stored.version
  from tree_of_hope_private.records as stored
  where stored.key = record_key
    and (stored.expires_at is null or stored.expires_at > statement_timestamp());
$$;

create function public.tree_of_hope_write(
  record_key text,
  record_value jsonb,
  expected_version uuid,
  ttl_days integer
)
returns boolean
language plpgsql security invoker
set search_path = ''
as $$
declare
  request_time timestamptz := statement_timestamp();
  expiry timestamptz := request_time + ttl_days * interval '1 day';
  written boolean;
begin
  if expected_version is null then
    insert into tree_of_hope_private.records as stored (key, value, expires_at)
      values (record_key, record_value, expiry)
      on conflict (key) do update
        set value = excluded.value, version = excluded.version, expires_at = excluded.expires_at
        where stored.expires_at <= request_time;
  else
    update tree_of_hope_private.records as stored
      set value = record_value, version = gen_random_uuid(), expires_at = expiry
      where stored.key = record_key and stored.version = expected_version
        and (stored.expires_at is null or stored.expires_at > request_time);
  end if;
  written := found;

  -- Expired login counters are safe to remove in small batches during login activity.
  if ttl_days is not null then
    with expired as (
      select key from tree_of_hope_private.records
      where expires_at <= request_time and key <> record_key
      order by expires_at
      limit 100 for update skip locked
    )
    delete from tree_of_hope_private.records as stored using expired
      where stored.key = expired.key;
  end if;

  return written;
end;
$$;

revoke all on function public.tree_of_hope_read(text) from public, anon, authenticated;
revoke all on function public.tree_of_hope_write(text, jsonb, uuid, integer) from public, anon, authenticated;
grant execute on function public.tree_of_hope_read(text) to service_role;
grant execute on function public.tree_of_hope_write(text, jsonb, uuid, integer) to service_role;

commit;
