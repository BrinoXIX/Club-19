create schema club_private;
create table public.club_people(id uuid primary key references auth.users on delete cascade, name text not null, admin boolean default false, active boolean default true, private boolean default false);
create function club_private.member(boss boolean default false) returns boolean language sql stable security definer set search_path='' as $$
select exists(select from public.club_people where id=auth.uid() and active and (not boss or admin))
$$;
create table public.club_passes(id uuid primary key default gen_random_uuid(), email text not null, expires timestamptz default now()+interval '7 days');
create function public.join_club(pass uuid, nickname text) returns void language plpgsql security definer set search_path='' as $$
begin
delete from public.club_passes where id=pass and lower(email)=lower((select email from auth.users where id=auth.uid() and email_confirmed_at is not null)) and expires>now();
if not found then raise exception 'An unused invitation for your confirmed email is required.'; end if;
insert into public.club_people(id,name) values(auth.uid(),nickname);
end $$;
revoke all on function public.join_club from public,anon;
grant execute on function public.join_club to authenticated;
create table public.club_items(id uuid primary key default gen_random_uuid(),owner uuid default auth.uid() not null,kind text not null,data jsonb not null,created timestamptz default now());
create table public.club_rooms(id uuid primary key default gen_random_uuid(),owner uuid default auth.uid() not null, name text not null,server text,members uuid[] not null,voice boolean default false);
create table public.club_posts(id uuid primary key default gen_random_uuid(),owner uuid default auth.uid() not null,room uuid references public.club_rooms on delete cascade,body text,attachment text,created timestamptz default now());
create table public.club_friends(id uuid primary key default gen_random_uuid(),owner uuid default auth.uid() not null,target uuid references public.club_people,accepted boolean default false,unique(owner,target));
do $$ declare t text; begin foreach t in array array['club_people','club_passes','club_items','club_rooms','club_posts','club_friends'] loop
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from public,anon,authenticated',t);
execute format('grant select,insert,update,delete on public.%I to authenticated',t);
execute format('alter publication supabase_realtime add table public.%I',t);
end loop; end $$;
revoke update on public.club_people,public.club_friends from authenticated;
grant update(name,private,active) on public.club_people to authenticated;
grant update(accepted) on public.club_friends to authenticated;
create policy directory on public.club_people for select using(club_private.member() or id=auth.uid());
create policy manage on public.club_people for update using(club_private.member(true) or (id=auth.uid() and active)) with check(club_private.member(true) or (id=auth.uid() and active));
create policy passes on public.club_passes for all using(club_private.member(true));
create policy personal on public.club_items for all using(owner=auth.uid() and club_private.member());
create policy friends on public.club_friends for select using(club_private.member() and auth.uid() in(owner,target));
create policy unfriend on public.club_friends for delete using(club_private.member() and auth.uid() in(owner,target));
create policy request on public.club_friends for insert with check(club_private.member() and owner=auth.uid() and not accepted and target<>owner);
create policy accept on public.club_friends for update using(club_private.member() and target=auth.uid());
create function club_private.allowed(ids uuid[]) returns boolean language sql stable security definer set search_path='' as $$
select not exists(select from public.club_people p where p.private and p.id=any(ids) and p.id<>auth.uid() and not exists(select from public.club_friends f where f.accepted and p.id in(f.owner,f.target) and auth.uid() in(f.owner,f.target)))
$$;
create policy rooms on public.club_rooms for select using(club_private.member() and (server is not null or auth.uid()=any(members)));
create policy channels on public.club_rooms for all using(server is not null and club_private.member(true));
create policy chats on public.club_rooms for insert with check(club_private.member() and owner=auth.uid() and server is null and auth.uid()=any(members) and club_private.allowed(members));
create policy read on public.club_posts for select using(exists(select from public.club_rooms where id=room));
create policy send on public.club_posts for insert with check(owner=auth.uid() and exists(select from public.club_rooms where id=room));
insert into storage.buckets(id,name,public,file_size_limit) values('club19','club19',false,15728640);
create policy club_read on storage.objects for select to authenticated using(bucket_id='club19' and exists(select from public.club_rooms r where r.id::text=split_part(storage.objects.name,'/',1)));
create policy club_write on storage.objects for insert to authenticated with check(bucket_id='club19' and exists(select from public.club_rooms r where r.id::text=split_part(storage.objects.name,'/',1)));
create function public.club_invited(pass uuid, address text) returns boolean language sql stable security definer set search_path='' as $$
select exists(select from public.club_passes where id=pass and lower(email)=lower(address) and expires>now())
$$;
revoke all on function public.club_invited from public;
grant execute on function public.club_invited to anon,authenticated;
