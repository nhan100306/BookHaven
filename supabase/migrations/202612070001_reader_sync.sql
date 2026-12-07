begin;

create table public.bookhaven_reader_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null check (length(item_key) between 1 and 200),
  payload jsonb not null check (octet_length(payload::text) <= 131072),
  changed_at timestamptz not null,
  primary key (user_id, item_key)
);

alter table public.bookhaven_reader_data enable row level security;
revoke all on public.bookhaven_reader_data from anon, authenticated;
grant select, insert, update on public.bookhaven_reader_data to authenticated;

create policy "Read own BookHaven data" on public.bookhaven_reader_data
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own BookHaven data" on public.bookhaven_reader_data
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own BookHaven data" on public.bookhaven_reader_data
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.bookhaven_save_reader_item(
  owner_id uuid, item text, value jsonb, version_at timestamptz
) returns void
language sql security invoker set search_path = ''
as $$
  insert into public.bookhaven_reader_data as existing (user_id, item_key, payload, changed_at)
  values (owner_id, item, value, version_at)
  on conflict (user_id, item_key) do update
    set payload = excluded.payload, changed_at = excluded.changed_at
    where existing.changed_at < excluded.changed_at;
$$;

revoke execute on function public.bookhaven_save_reader_item(uuid, text, jsonb, timestamptz) from public, anon;
grant execute on function public.bookhaven_save_reader_item(uuid, text, jsonb, timestamptz) to authenticated;

commit;
