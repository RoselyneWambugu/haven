-- Therapists (and only therapists) can have a profile picture. Members have avatars.
-- The picture is public on purpose: the public profile is what members see. Files live in a folder named for the therapist's sign-in id.
alter table private.therapists add column if not exists photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('therapist-photos', 'therapist-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Policies can't read the private schema, so the "is this a therapist?" check is a small function of its own.
create or replace function public.is_therapist_user() returns boolean
language sql stable security definer set search_path = ''
as $$ select private.therapist_of((select auth.uid())) is not null $$;
revoke all on function public.is_therapist_user() from public, anon;
grant execute on function public.is_therapist_user() to authenticated;

drop policy if exists therapist_photos_add_own on storage.objects;
create policy therapist_photos_add_own on storage.objects for insert to authenticated
  with check (bucket_id = 'therapist-photos' and (storage.foldername(name))[1] = (select auth.uid())::text and public.is_therapist_user());
drop policy if exists therapist_photos_delete_own on storage.objects;
create policy therapist_photos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'therapist-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- The therapist points their profile at a file they uploaded (or clears it with null). The server checks it is theirs and really exists.
create or replace function public.portal_set_photo(p_path text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_member();
  tid text := private.therapist_of(uid);
  old text;
begin
  if tid is null then return private.fail('not-therapist', 'This account isn’t linked to a therapist.'); end if;
  if p_path is not null then
    if p_path !~ ('^' || uid::text || '/[A-Za-z0-9._-]+\.(jpg|png|webp)$') then return private.fail('photo', 'That picture couldn’t be used. Try another.'); end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'therapist-photos' and o.name = p_path) then return private.fail('photo', 'That picture didn’t upload. Try again.'); end if;
  end if;
  select t.photo_path into old from private.therapists t where t.id = tid;
  update private.therapists set photo_path = p_path where id = tid;
  return jsonb_build_object('ok', true, 'old', old);
end;
$$;
revoke all on function public.portal_set_photo(text) from public, anon;
grant execute on function public.portal_set_photo(text) to authenticated;

-- Members see the picture in the directory.
select private.patch_function('public.therapist_directory()'::regprocedure, '''id'', t\.id, ''name'', t\.name,', '''id'', t.id, ''photo_path'', t.photo_path, ''name'', t.name,', '''photo_path''');
