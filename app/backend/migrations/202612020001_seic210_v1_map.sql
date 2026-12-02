-- SEIC 210 v1: map version, robot loop and test points for the M5 Demo Day room.
-- Scan "SEIC210v1" captured Dec 1, 2026 (Scaniverse / Niantic). The web GLB is in the same
-- frame as the VPS map, like HSS 349 v3: right-handed, y up, meters, world z = -unity z,
-- node y = 0 (the viewer adds FLOOR_Y = -1.36 for this map).
--
-- Same site as HSS 349 on purpose: operator and administrator roles are per site, so a new
-- site would lock the operator page and the Go to button until roles were copied. HSS 349
-- data is untouched; the web app picks the map through lib/spatial/activeMap.ts.
--
-- Pilot-test loop (Dec 1 feedback): TP1 to TP5 are the robot's stops, so each test point
-- has a graph node at the same spot and the 5 robot paths form one loop.
-- Positions were picked on the scan about 1 m from walls and clear of tables, and the floor
-- marks are taped to these positions on Thu Dec 3 before any attempt. Because the mark is
-- placed at the stored position, the references are stored as verified (error is computed
-- only for verified points, at insert time). If a mark has to move, update its position and
-- re-run the error backfill at the end of this file.
--
-- Run once in the Supabase SQL editor. Safe to re-run.
begin;

insert into public.map_versions
  (map_version_id, site_id, version_label, publication_state, world_frame,
   vps_status, current_graph_revision, current_path_state_revision, captured_at, published_at)
values
  ('c2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'SEIC210-v1', 'published',
   '{"units":"meters","up_axis":"y","handedness":"right","frame_id":"seic210-v1","origin_description":"SEIC 210 whole room, v1 scan (Dec 1, 2026). VPS map frame."}'::jsonb,
   'not_configured', 1, 1, '2026-12-01T14:00:00-08:00', now())
on conflict (map_version_id) do nothing;

insert into public.graph_nodes (node_id, map_version_id, graph_revision, label, position) values
  ('c3000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,'TP1 Near door','{"x_m":1.50,"y_m":0,"z_m":7.45}'),
  ('c3000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001',1,'TP2 Far corner','{"x_m":4.95,"y_m":0,"z_m":4.75}'),
  ('c3000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000001',1,'TP3 Side aisle','{"x_m":4.40,"y_m":0,"z_m":1.15}'),
  ('c3000000-0000-4000-8000-000000000004','c2000000-0000-4000-8000-000000000001',1,'TP4 Middle aisle','{"x_m":1.40,"y_m":0,"z_m":1.70}'),
  ('c3000000-0000-4000-8000-000000000005','c2000000-0000-4000-8000-000000000001',1,'TP5 Left side','{"x_m":-2.30,"y_m":0,"z_m":3.30}')
on conflict (node_id) do nothing;

-- One loop: TP1, TP2, TP3, TP4, TP5, back to TP1. All open and robot-allowed.
insert into public.path_segments
  (segment_id, map_version_id, graph_revision, label, start_node_id, end_node_id,
   direction, distance_m, geometry, availability, robot_access, last_state_revision, updated_at) values
  ('c4000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,'TP1 to TP2',
   'c3000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000002',
   'bidirectional',4.381,'[{"x_m":1.50,"y_m":0,"z_m":7.45},{"x_m":4.95,"y_m":0,"z_m":4.75}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001',1,'TP2 to TP3',
   'c3000000-0000-4000-8000-000000000002','c3000000-0000-4000-8000-000000000003',
   'bidirectional',3.642,'[{"x_m":4.95,"y_m":0,"z_m":4.75},{"x_m":4.40,"y_m":0,"z_m":1.15}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000001',1,'TP3 to TP4',
   'c3000000-0000-4000-8000-000000000003','c3000000-0000-4000-8000-000000000004',
   'bidirectional',3.050,'[{"x_m":4.40,"y_m":0,"z_m":1.15},{"x_m":1.40,"y_m":0,"z_m":1.70}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000004','c2000000-0000-4000-8000-000000000001',1,'TP4 to TP5',
   'c3000000-0000-4000-8000-000000000004','c3000000-0000-4000-8000-000000000005',
   'bidirectional',4.031,'[{"x_m":1.40,"y_m":0,"z_m":1.70},{"x_m":-2.30,"y_m":0,"z_m":3.30}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000005','c2000000-0000-4000-8000-000000000001',1,'TP5 to TP1',
   'c3000000-0000-4000-8000-000000000005','c3000000-0000-4000-8000-000000000001',
   'bidirectional',5.627,'[{"x_m":-2.30,"y_m":0,"z_m":3.30},{"x_m":1.50,"y_m":0,"z_m":7.45}]','open','allowed',1,now())
on conflict (segment_id) do nothing;

insert into public.destinations
  (destination_id, site_id, map_version_id, graph_revision, node_id, name, description, is_active, updated_at) values
  ('c5000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000001','TP1 Near door','Robot stop and test point TP1 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000002','TP2 Far corner','Robot stop and test point TP2 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000003','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000003','TP3 Side aisle','Robot stop and test point TP3 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000004','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000004','TP4 Middle aisle','Robot stop and test point TP4 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000005','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000005','TP5 Left side','Robot stop and test point TP5 in SEIC 210',true,now())
on conflict (destination_id) do nothing;

-- Test points at the robot's stops. Tape from the walls on Dec 3 (walls as seen on the scan):
--   TP1 Near door: 0.77 m from the angled (door) wall, 4.23 m from the left wall
--   TP2 Far corner: 1.02 m from the angled wall, 1.71 m from the right wall
--   TP3 Side aisle: 1.33 m from the right wall, 4.48 m from the front wall
--   TP4 Middle aisle: 4.37 m from the right wall, 4.58 m from the front wall
--   TP5 Left side: 1.54 m from the left wall, 5.62 m from the front wall
insert into public.test_points
  (test_point_id, map_version_id, label, purpose, reference_position, reference_method,
   reference_uncertainty_m, reference_is_verified, is_synthetic)
values
  ('c6000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'TP1 Near door', 'evaluation',
   '{"x_m":1.50,"y_m":0,"z_m":7.45}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position from two walls on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000001', 'TP2 Far corner', 'evaluation',
   '{"x_m":4.95,"y_m":0,"z_m":4.75}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position from two walls on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000003', 'c2000000-0000-4000-8000-000000000001', 'TP3 Side aisle', 'evaluation',
   '{"x_m":4.40,"y_m":0,"z_m":1.15}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position from two walls on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000004', 'c2000000-0000-4000-8000-000000000001', 'TP4 Middle aisle', 'evaluation',
   '{"x_m":1.40,"y_m":0,"z_m":1.70}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position from two walls on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000005', 'c2000000-0000-4000-8000-000000000001', 'TP5 Left side', 'evaluation',
   '{"x_m":-2.30,"y_m":0,"z_m":3.30}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position from two walls on Dec 3, 2026', 0.15, true, false)
on conflict (map_version_id, label) do nothing;

commit;

-- Check:
-- select label, position from public.graph_nodes where map_version_id = 'c2000000-0000-4000-8000-000000000001' order by label;
-- select label, distance_m, robot_access from public.path_segments where map_version_id = 'c2000000-0000-4000-8000-000000000001' order by label;
-- select label, reference_position, reference_is_verified from public.test_points
--   where map_version_id = 'c2000000-0000-4000-8000-000000000001' order by label;
--
-- Error backfill (only if a test point position is corrected after attempts were saved):
-- update public.localization_attempts a
-- set horizontal_error_m = sqrt(power((p.world_position->>'x_m')::float8 - (t.reference_position->>'x_m')::float8, 2)
--                             + power((p.world_position->>'z_m')::float8 - (t.reference_position->>'z_m')::float8, 2)),
--     error_is_valid = true
-- from public.pose_samples p, public.test_points t
-- where a.valid_pose_sample_id = p.sample_id and t.test_point_id = a.test_point_id
--   and t.reference_is_verified and a.map_version_id = 'c2000000-0000-4000-8000-000000000001';
