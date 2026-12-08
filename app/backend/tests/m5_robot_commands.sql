-- Run after the M5 robot command migration on a disposable database.
\set ON_ERROR_STOP on
begin;

create function pg_temp.assert_true(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAIL: %', label; end if;
  raise notice 'PASS: %', label;
end;
$$;

insert into auth.users(id) values
  ('aa000000-0000-4000-8000-000000000001'),
  ('aa000000-0000-4000-8000-000000000002');
update public.site_memberships set role = 'operator'
  where user_id = 'aa000000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aa000000-0000-4000-8000-000000000001', true);
do $$ begin
  begin
    perform public.m5_issue_robot_command('robot-test-phone',
      'c6000000-0000-4000-8000-000000000002');
    raise exception 'visitor issued a command';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'aa000000-0000-4000-8000-000000000002', true);
select pg_temp.assert_true((public.m5_issue_robot_command('robot-test-phone',
  'c6000000-0000-4000-8000-000000000002')->>'created')::boolean,
  'operator issues TP2 before Start run');
reset role;
select pg_temp.assert_true((select session_id is null and issued_by =
  'aa000000-0000-4000-8000-000000000002'::uuid from public.robot_commands
  where device_id = 'robot-test-phone' and status = 'pending'),
  'command is attributed to operator and does not invent a run');

set local role service_role;
select pg_temp.assert_true((public.m5_current_robot_command('robot-test-phone')->>'test_point_label')
  = 'TP2 Back middle', 'phone can read the pending target');
reset role;

set local role anon;
select pg_temp.assert_true((public.m5_public_robot_command('robot-test-phone',
  'c2000000-0000-4000-8000-000000000001')->>'test_point_label') = 'TP2 Back middle',
  'public live map sees target on the published demo map');
select pg_temp.assert_true(public.m5_public_robot_command('robot-test-phone',
  'b2000000-0000-4000-8000-000000000001') is null,
  'live map cannot read a command through the wrong map');
do $$ begin
  begin
    perform public.m5_current_robot_command('robot-test-phone');
    raise exception 'anonymous client read the phone-only command function';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aa000000-0000-4000-8000-000000000002', true);
select pg_temp.assert_true(not (public.m5_issue_robot_command('robot-test-phone',
  'c6000000-0000-4000-8000-000000000002')->>'created')::boolean,
  'repeated target reuses the pending command');
select pg_temp.assert_true((public.m5_issue_robot_command('robot-test-phone',
  'c6000000-0000-4000-8000-000000000003')->>'created')::boolean,
  'new target replaces the old pending command');
reset role;
select pg_temp.assert_true((select count(*) = 1 from public.robot_commands
  where device_id = 'robot-test-phone' and status = 'pending'),
  'one pending command per phone');
select pg_temp.assert_true((select count(*) = 1 from public.robot_commands
  where device_id = 'robot-test-phone' and status = 'rejected'
    and reason = 'Superseded by a later command'),
  'superseded command stays in history');

-- The wrong phone and an offline attempt captured before the command do not
-- close the current target. A newly recorded attempt at TP3 does.
insert into public.localization_attempts(attempt_id, map_version_id, test_point_id,
  device_id, sdk_version, mode, data_origin, condition_label, camera_direction,
  started_at, ended_at, outcome, failure_reason)
values
  ('aa000000-0000-4000-8000-000000000011',
   'c2000000-0000-4000-8000-000000000001', 'c6000000-0000-4000-8000-000000000003',
   'another-phone', 'NSDK 4.1.0', 'live', 'live_sdk', 'test', 'yaw 0 deg',
   now(), now(), 'cancelled', 'cancelled on phone'),
  ('aa000000-0000-4000-8000-000000000012',
   'c2000000-0000-4000-8000-000000000001', 'c6000000-0000-4000-8000-000000000003',
   'robot-test-phone', 'NSDK 4.1.0', 'live', 'live_sdk', 'test', 'yaw 0 deg',
   now() - interval '1 minute', now() - interval '1 minute',
   'cancelled', 'offline try before command');
select pg_temp.assert_true((select count(*) = 1 from public.robot_commands
  where device_id = 'robot-test-phone' and status = 'pending'),
  'wrong-phone and earlier offline attempts leave command pending');

insert into public.localization_attempts(attempt_id, map_version_id, test_point_id,
  device_id, sdk_version, mode, data_origin, condition_label, camera_direction,
  started_at, ended_at, outcome, failure_reason)
values ('aa000000-0000-4000-8000-000000000013',
  'c2000000-0000-4000-8000-000000000001', 'c6000000-0000-4000-8000-000000000003',
  'robot-test-phone', 'NSDK 4.1.0', 'live', 'live_sdk', 'test', 'yaw 0 deg',
  now(), now(), 'cancelled', 'arrived and cancelled localization');
select pg_temp.assert_true((select status = 'applied' and applied_attempt_id =
  'aa000000-0000-4000-8000-000000000013'::uuid from public.robot_commands
  where device_id = 'robot-test-phone' and test_point_id =
    'c6000000-0000-4000-8000-000000000003'),
  'new live attempt at target closes the command');

set local role service_role;
select pg_temp.assert_true(public.m5_current_robot_command('robot-test-phone') is null,
  'phone sees no command after arrival');
reset role;

-- A later command links to an active run for the same phone and map.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aa000000-0000-4000-8000-000000000002', true);
insert into public.navigation_sessions(user_id, site_id, map_version_id,
  agent_type, device_id, mode, data_origin)
values ('aa000000-0000-4000-8000-000000000002',
  'b1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'robot_proxy', 'robot-test-phone', 'live', 'live_sdk');
select public.m5_issue_robot_command('robot-test-phone',
  'c6000000-0000-4000-8000-000000000004');
reset role;
select pg_temp.assert_true((select c.session_id = s.session_id
  from public.robot_commands c join public.navigation_sessions s
    on s.device_id = c.device_id and s.map_version_id = c.map_version_id
  where c.device_id = 'robot-test-phone' and c.status = 'pending'),
  'command links the active run when one exists');

rollback;
