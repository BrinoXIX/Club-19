begin;
insert into auth.users(id,email,email_confirmed_at) values('00000000-1111-4111-8111-000000000009','push-check@example.invalid',now());
set local request.jwt.claim.sub='00000000-1111-4111-8111-000000000009';
set local role authenticated;
select public.join_club('Trial');
select public.club_device('{"endpoint":"https://example.invalid/test","keys":{"auth":"dummy","p256dh":"dummy"}}','UTC',extract(hour from now() at time zone 'UTC')::int);
insert into public.club_items(kind,data) values ('Tasks','{"done":true,"date":"2000-01-01"}'),('Tasks','{"date":"3000-01-01"}');
reset role;
do $$
declare t uuid; a uuid;
begin
 perform club_private.dispatch();
 if exists(select from club_private.devices where member=auth.uid() and ticket is not null) then raise exception 'wrong reminder';end if;
 insert into public.club_items(kind,data) values('Tasks','{"date":"2000-01-01"}');
 update public.club_people set active=false where id=auth.uid();
 perform club_private.dispatch();
 if exists(select from club_private.devices where member=auth.uid() and ticket is not null) then raise exception 'banned';end if;
 begin perform public.join_club('Retry'); raise exception 'rejoined';exception when unique_violation then null;end;
 update public.club_people set active=true where id=auth.uid();
 perform club_private.dispatch();
 select ticket into strict t from club_private.devices where member=auth.uid();
 select ack into strict a from public.claim_reminders(t) where sub->>'endpoint'='https://example.invalid/test';
 if exists(select from public.claim_reminders(t)) then raise exception 'replay';end if;
 perform public.finish_reminder(a,false);
 perform club_private.dispatch();
 if exists(select from club_private.devices where member=auth.uid() and ticket is not null) then raise exception 'duplicate';end if;
end $$;
select jobname,active,schedule from cron.job where jobname='club-task-reminders';
rollback;
