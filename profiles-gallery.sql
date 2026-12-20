-- Apply after schema.sql. Assign the single gallery owner separately in the SQL editor.
alter table public.club_people
 add column bio text not null default '' check(char_length(bio)<=240),
 add column avatar text check(avatar is null or avatar ~ ('^'||id::text||'/[0-9a-f-]{36}[.]jpg$')),
 add column gallery_owner boolean not null default false;
create unique index club_gallery_single_owner on public.club_people(gallery_owner) where gallery_owner;
grant update(bio,avatar) on public.club_people to authenticated;
revoke update(active) on public.club_people from authenticated;
alter policy manage on public.club_people
 using ((id=auth.uid() and active) or (club_private.member(true) and not admin and not gallery_owner))
 with check ((id=auth.uid() and active) or (club_private.member(true) and not admin and not gallery_owner));

create function public.club_moderate(member_id uuid,operation text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not club_private.member(true) or member_id=auth.uid() then
   raise exception 'Admin access required' using errcode='42501';
 end if;
 perform 1 from public.club_people where id=member_id and not admin and not gallery_owner for update;
 if not found then raise exception 'Protected or missing member' using errcode='42501'; end if;
 if operation in ('ban','unban') then
   update public.club_people set active=(operation='unban') where id=member_id;
 elsif operation='remove' then
   delete from public.club_passes where lower(email)=(select lower(email) from auth.users where id=member_id);
   delete from public.club_friends where owner=member_id or target=member_id;
   update public.club_rooms set members=array_remove(members,member_id) where server is null and member_id=any(members);
   delete from public.club_people where id=member_id;
 else raise exception 'Unknown operation'; end if;
end $$;
revoke all on function public.club_moderate(uuid,text) from public,anon;
grant execute on function public.club_moderate(uuid,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('club-avatars','club-avatars',false,2097152,array['image/jpeg']),
 ('club-gallery','club-gallery',false,26214400,array['image/jpeg','image/png','image/webp','image/avif','image/heic','image/heif']);
create policy avatar_read on storage.objects for select to authenticated
 using(bucket_id='club-avatars' and club_private.member() and exists(select from public.club_people p where p.avatar=storage.objects.name or p.id=auth.uid() and p.id::text=split_part(storage.objects.name,'/',1)));
create policy avatar_upload on storage.objects for insert to authenticated
 with check(bucket_id='club-avatars' and club_private.member() and split_part(name,'/',1)=auth.uid()::text);
create policy avatar_delete on storage.objects for delete to authenticated
 using(bucket_id='club-avatars' and club_private.member() and split_part(name,'/',1)=auth.uid()::text);
create policy personal_gallery on storage.objects for all to authenticated
 using(bucket_id='club-gallery' and split_part(name,'/',1)=auth.uid()::text and exists(
 select from public.club_people p where p.id=auth.uid() and p.active and p.gallery_owner));
