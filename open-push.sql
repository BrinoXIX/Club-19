drop function public.club_invited(uuid,text);
drop function public.join_club(uuid,text);
revoke all on public.club_passes from authenticated,anon;
create function public.join_club(nickname text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Confirm your email first'; end if;
 if length(trim(nickname)) not between 1 and 64 then raise exception 'Choose a display name of 1 to 64 characters'; end if;
 insert into public.club_people(id,name) values(auth.uid(),trim(nickname));
end $$;
revoke all on function public.join_club(text) from public,anon;
grant execute on function public.join_club(text) to authenticated;

create extension if not exists pg_cron;
create extension if not exists pg_net;
create table club_private.devices(
 endpoint text primary key check(length(endpoint)<1800),
 member uuid not null references public.club_people on delete cascade,
 subscription jsonb not null check(pg_column_size(subscription)<4096),
 zone text not null, hour int not null check(hour between 0 and 23),
 sent date, ticket uuid, receipt uuid, attempted timestamptz);
revoke all on club_private.devices from public,anon,authenticated;
create function public.club_device(sub jsonb, tz text, hr int) returns int language plpgsql security definer set search_path='' as $$
declare ep text:=sub->>'endpoint'; result int;
begin
 if not club_private.member() then raise exception 'Membership required'; end if;
 if hr=-1 then delete from club_private.devices where endpoint=ep and member=auth.uid();return null;end if;
 if hr=-2 then select hour into result from club_private.devices where endpoint=ep and member=auth.uid();return result;end if;
 if not exists(select from pg_catalog.pg_timezone_names where name=tz) or sub#>>'{keys,auth}' is null or sub#>>'{keys,p256dh}' is null then raise exception 'Invalid subscription';end if;
 if (select count(*) from club_private.devices where member=auth.uid() and endpoint<>ep)>=10 then raise exception 'Device limit reached';end if;
 insert into club_private.devices(endpoint,member,subscription,zone,hour) values(ep,auth.uid(),sub,tz,hr)
 on conflict(endpoint) do update set subscription=sub,zone=tz,hour=hr where club_private.devices.member=auth.uid();
 if not found then raise exception 'Subscription already linked';end if;
 return hr;
end $$;
revoke all on function public.club_device from public,anon;
grant execute on function public.club_device to authenticated;

create function club_private.dispatch() returns void language plpgsql security definer set search_path='' as $$
declare t uuid:=gen_random_uuid();
begin
 update club_private.devices d set ticket=t,attempted=now()
 where extract(hour from now() at time zone zone)=hour and sent is distinct from (now() at time zone zone)::date
 and exists(select from public.club_people where id=d.member and active)
 and exists(select from public.club_items i where i.owner=d.member and kind='Tasks' and coalesce(data->>'done','false')<>'true'
 and coalesce(nullif(data->>'date',''),'')<=to_char(now() at time zone d.zone,'YYYY-MM-DD'));
 if found then perform net.http_post(url:='https://club19-workspace.vercel.app/api/reminders',body:=jsonb_build_object('ticket',t),timeout_milliseconds:=25000);end if;
end $$;
revoke all on function club_private.dispatch from public,anon,authenticated;
create function public.claim_reminders(token uuid) returns table(sub jsonb, ack uuid) language sql security definer set search_path='' as $$
 update club_private.devices d set ticket=null,receipt=gen_random_uuid() where ticket=token and attempted>now()-interval '5 minutes'
 and exists(select from public.club_people where id=d.member and active)
 returning subscription,receipt
$$;
revoke all on function public.claim_reminders from public;
grant execute on function public.claim_reminders to anon;
select cron.schedule('club-task-reminders','*/15 * * * *','select club_private.dispatch()');
create function public.finish_reminder(ack uuid,expired boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if expired then delete from club_private.devices where receipt=ack;
 else update club_private.devices set receipt=null,sent=(now() at time zone zone)::date where receipt=ack;end if;
end $$;
revoke all on function public.finish_reminder from public;
grant execute on function public.finish_reminder to anon;
