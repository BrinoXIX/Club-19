create or replace function club_private.dispatch() returns void language plpgsql security definer set search_path='' as $$
declare t uuid:=gen_random_uuid();
begin
 update club_private.devices d set ticket=t,receipt=null,attempted=now()
 where (attempted is null or attempted < date_bin(interval '20 minutes',now(),timestamptz '2000-01-01 00:00 UTC'))
 and exists(select from public.club_people where id=d.member and active)
 and exists(select from public.club_items i where i.owner=d.member and kind='Tasks' and coalesce(data->>'done','false')<>'true'
 and coalesce(nullif(data->>'date',''),'')<=to_char(now() at time zone d.zone,'YYYY-MM-DD'));
 if found then perform net.http_post(url:='https://club19-workspace.vercel.app/api/reminders',body:=jsonb_build_object('ticket',t),timeout_milliseconds:=25000);end if;
end $$;
select cron.schedule('club-task-reminders','*/20 * * * *','select club_private.dispatch()');
