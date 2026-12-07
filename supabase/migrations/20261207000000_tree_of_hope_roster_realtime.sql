begin;

create table public.tree_of_hope_roster_revision (
  id smallint primary key check (id = 1),
  version uuid not null default gen_random_uuid()
);
insert into public.tree_of_hope_roster_revision (id) values (1);

alter table public.tree_of_hope_roster_revision enable row level security;
revoke all on table public.tree_of_hope_roster_revision from public, anon, authenticated;
grant select on table public.tree_of_hope_roster_revision to anon, authenticated;
grant select, update on table public.tree_of_hope_roster_revision to service_role;
create policy "Read the public roster revision"
  on public.tree_of_hope_roster_revision for select to anon, authenticated using (id = 1);

create function tree_of_hope_private.publish_roster_revision()
returns trigger
language plpgsql security invoker
set search_path = ''
as $$
begin
  update public.tree_of_hope_roster_revision set version = new.version where id = 1;
  return new;
end;
$$;
revoke all on function tree_of_hope_private.publish_roster_revision() from public, anon, authenticated;
grant execute on function tree_of_hope_private.publish_roster_revision() to service_role;

create trigger tree_of_hope_roster_changed
after insert or update on tree_of_hope_private.records
for each row when (new.key = 'donations.json')
execute function tree_of_hope_private.publish_roster_revision();

alter publication supabase_realtime add table public.tree_of_hope_roster_revision;
notify pgrst, 'reload schema';

commit;
