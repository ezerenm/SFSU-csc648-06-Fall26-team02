-- Device-targeted robot commands for the SEIC 210 pilot. Apply after the M4
-- migrations and 202612020001_seic210_v1_map.sql.
begin;

-- The operator may issue a command before Start run, so the run link is optional.
alter table public.robot_commands alter column session_id drop not null;
alter table public.robot_commands add column device_id text;
alter table public.robot_commands add column test_point_id uuid;
alter table public.robot_commands add column issued_by uuid references auth.users(id);
alter table public.robot_commands add column applied_attempt_id uuid
  references public.localization_attempts(attempt_id);
update public.robot_commands c set device_id = s.device_id
  from public.navigation_sessions s where s.session_id = c.session_id;
alter table public.robot_commands alter column device_id set not null;
alter table public.robot_commands add constraint robot_commands_device_id_check
  check (length(btrim(device_id)) between 1 and 120);
alter table public.robot_commands add constraint robot_commands_test_point_same_map
  foreign key (map_version_id, test_point_id)
  references public.test_points(map_version_id, test_point_id);

-- Older M3 commands can be associated with a run. New destination commands may
-- have no run, but any supplied run must be a robot run for this same device.
drop trigger robot_commands_robot_session on public.robot_commands;
create function private.m5_check_robot_command() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.device_id is null and new.session_id is not null then
    select s.device_id into new.device_id from public.navigation_sessions s
      where s.session_id = new.session_id and s.map_version_id = new.map_version_id;
  end if;
  if new.session_id is not null and not exists (
    select 1 from public.navigation_sessions s
    where s.session_id = new.session_id and s.map_version_id = new.map_version_id
      and s.device_id = new.device_id and s.agent_type = 'robot_proxy'
  ) then
    raise exception 'Command run must belong to this robot phone and map'
      using errcode = '23514';
  end if;
  if new.command = 'set_destination' and new.test_point_id is not null and not exists (
    select 1 from public.test_points t join public.destinations d
      on d.map_version_id = t.map_version_id and d.destination_id = new.destination_id
    where t.test_point_id = new.test_point_id and t.map_version_id = new.map_version_id
      and d.name = t.label
  ) then
    raise exception 'Destination must match the target test point'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger robot_commands_robot_session
  before insert or update of session_id, map_version_id, device_id, test_point_id, destination_id
  on public.robot_commands for each row
  execute function private.m5_check_robot_command();

-- At most one command awaits each phone, even when runs or maps change.
with duplicates as (
  select command_id, row_number() over (
    partition by device_id order by issued_at desc, command_id desc
  ) as rank
  from public.robot_commands where command = 'set_destination' and status = 'pending'
)
update public.robot_commands c set status = 'rejected', reason = 'Superseded by a later command'
  from duplicates d where c.command_id = d.command_id and d.rank > 1;
create unique index robot_commands_one_pending_device_idx
  on public.robot_commands(device_id)
  where command = 'set_destination' and status = 'pending';
create index robot_commands_target_attempt_idx
  on public.robot_commands(map_version_id, device_id, test_point_id)
  where command = 'set_destination' and status = 'pending';

-- The caller's Supabase Auth identity is checked in the database. The server
-- forwards its access token and never uses the service-role key for issuance.
create function public.m5_issue_robot_command(p_device_id text, p_test_point_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_device_id text := btrim(p_device_id);
  v_point public.test_points%rowtype;
  v_destination public.destinations%rowtype;
  v_map public.map_versions%rowtype;
  v_current public.robot_commands%rowtype;
  v_new public.robot_commands%rowtype;
  v_session_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if v_device_id is null or length(v_device_id) not between 1 and 120 then
    raise exception 'Invalid device_id' using errcode = '22023';
  end if;
  select * into v_point from public.test_points t
    where t.test_point_id = p_test_point_id and not t.is_synthetic;
  if not found then
    raise exception 'Unknown real test point' using errcode = '22023';
  end if;
  select * into v_map from public.map_versions m
    where m.map_version_id = v_point.map_version_id and m.publication_state = 'published';
  if not found then
    raise exception 'Map is not published' using errcode = '22023';
  end if;
  if not private.has_site_role(v_map.site_id, array['operator', 'administrator']) then
    raise exception 'Operator or administrator role required' using errcode = '42501';
  end if;
  select * into v_destination from public.destinations d
    where d.map_version_id = v_point.map_version_id
      and d.graph_revision = v_map.current_graph_revision
      and d.name = v_point.label and d.is_active
    order by d.destination_id limit 1;
  if not found then
    raise exception 'Test point has no active destination' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_device_id, 0));
  select * into v_current from public.robot_commands c
    where c.device_id = v_device_id and c.command = 'set_destination'
      and c.status = 'pending' for update;
  if found then
    if v_current.map_version_id <> v_point.map_version_id then
      raise exception 'Device has an open command on another map' using errcode = '23505';
    end if;
    if v_current.test_point_id = p_test_point_id then
      return jsonb_build_object('command_id', v_current.command_id,
        'device_id', v_device_id, 'map_version_id', v_point.map_version_id,
        'test_point_id', p_test_point_id, 'test_point_label', v_point.label,
        'destination_id', v_current.destination_id,
        'issued_at', v_current.issued_at, 'status', 'pending', 'created', false);
    end if;
    update public.robot_commands set status = 'rejected', reason = 'Superseded by a later command'
      where command_id = v_current.command_id;
  end if;

  select s.session_id into v_session_id from public.navigation_sessions s
    where s.map_version_id = v_point.map_version_id and s.device_id = v_device_id
      and s.agent_type = 'robot_proxy' and s.mode = 'live' and s.status = 'active'
    order by s.started_at desc limit 1;
  insert into public.robot_commands(session_id, map_version_id, device_id,
    command, destination_id, test_point_id, issued_by)
  values (v_session_id, v_point.map_version_id, v_device_id,
    'set_destination', v_destination.destination_id, p_test_point_id, auth.uid())
  returning * into v_new;
  return jsonb_build_object('command_id', v_new.command_id,
    'device_id', v_device_id, 'map_version_id', v_point.map_version_id,
    'test_point_id', p_test_point_id, 'test_point_label', v_point.label,
    'destination_id', v_destination.destination_id,
    'issued_at', v_new.issued_at, 'status', 'pending', 'created', true);
end;
$$;
revoke all on function public.m5_issue_robot_command(text, uuid) from public, anon;
grant execute on function public.m5_issue_robot_command(text, uuid) to authenticated;

-- A live attempt recorded at the commanded point closes that command in the
-- same transaction. The phone's try must start after the command was issued.
create function private.m5_complete_robot_command() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.mode = 'live' and new.data_origin = 'live_sdk'
      and new.outcome <> 'in_progress' then
    update public.robot_commands c set status = 'applied', applied_attempt_id = new.attempt_id
      where c.map_version_id = new.map_version_id and c.device_id = new.device_id
        and c.test_point_id = new.test_point_id and c.command = 'set_destination'
        and c.status = 'pending' and new.started_at >= c.issued_at;
  end if;
  return new;
end;
$$;
create trigger m5_attempt_completes_robot_command
  after insert on public.localization_attempts for each row
  execute function private.m5_complete_robot_command();

-- The phone's shared device token is checked by the Next.js GET route.
create function public.m5_current_robot_command(p_device_id text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('command_id', c.command_id,
    'device_id', c.device_id, 'map_version_id', c.map_version_id,
    'test_point_id', c.test_point_id, 'test_point_label', t.label,
    'destination_id', c.destination_id, 'issued_at', c.issued_at,
    'status', c.status)
  from public.robot_commands c join public.test_points t
    on t.test_point_id = c.test_point_id and t.map_version_id = c.map_version_id
  where c.device_id = btrim(p_device_id) and c.command = 'set_destination'
    and c.status = 'pending';
$$;
revoke all on function public.m5_current_robot_command(text) from public, anon, authenticated;
grant execute on function public.m5_current_robot_command(text) to service_role;

-- The public /live page may show the current target for a published demo map.
-- Private-site commands remain invisible to browsers.
create function public.m5_public_robot_command(p_device_id text, p_map_version_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('command_id', c.command_id,
    'device_id', c.device_id, 'map_version_id', c.map_version_id,
    'test_point_id', c.test_point_id, 'test_point_label', t.label,
    'destination_id', c.destination_id, 'issued_at', c.issued_at,
    'status', c.status)
  from public.robot_commands c join public.test_points t
    on t.test_point_id = c.test_point_id and t.map_version_id = c.map_version_id
  join public.map_versions m on m.map_version_id = c.map_version_id
  join public.sites s on s.site_id = m.site_id
  where c.device_id = btrim(p_device_id) and c.map_version_id = p_map_version_id
    and c.command = 'set_destination' and c.status = 'pending'
    and m.publication_state = 'published' and s.is_public_demo;
$$;
revoke all on function public.m5_public_robot_command(text, uuid) from public;
grant execute on function public.m5_public_robot_command(text, uuid) to anon, authenticated;

commit;
