begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bookhaven-personal-music', 'bookhaven-personal-music', false, 52428800, array['audio/*']);

create policy "Read own BookHaven music" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'bookhaven-personal-music'
    and storage.foldername(name) = array[(select auth.uid())::text]
  );

create policy "Upload own BookHaven music" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'bookhaven-personal-music'
    and storage.foldername(name) = array[(select auth.uid())::text]
  );

create policy "Delete own BookHaven music" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'bookhaven-personal-music'
    and storage.foldername(name) = array[(select auth.uid())::text]
  );

commit;
