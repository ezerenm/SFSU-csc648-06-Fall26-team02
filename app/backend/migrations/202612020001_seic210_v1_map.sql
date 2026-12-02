-- SEIC 210 v1: map version, robot paths and test points for the M5 Demo Day room.
-- Scan "SEIC210v1" captured Dec 1, 2026 (Scaniverse / Niantic). The web GLB is in the same
-- frame as the VPS map, like HSS 349 v3: right-handed, y up, meters, world z = -unity z,
-- node y = 0 (the viewer adds FLOOR_Y = -1.36 for this map).
--
-- Same site as HSS 349 on purpose: operator and administrator roles are per site, so a new
-- site would lock the operator page and the Go to button until roles were copied. HSS 349
-- data is untouched; the web app picks the map through lib/spatial/activeMap.ts.
--
-- Room (as the class sees it): colourful back wall, front wall opposite it, door wall with
-- the only door near the back, window wall opposite the door wall.
-- Pilot-test stops (Dec 1 feedback): 6 test points spread over the room, each with a graph
-- node at the same spot. Paths bend around the tables (multi-point geometry) and keep at
-- least 0.3 m from tables, chairs and walls; J1 is a plain junction where two paths meet.
-- Positions were picked on the scan about 1 m or more from walls, and the floor marks are
-- taped to these positions on Thu Dec 3 before any attempt. Because each mark is placed at the
-- stored position, references are stored as verified (error is computed only for verified
-- points, at insert time). If a mark has to move, update it and run the backfill at the end.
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
  ('c3000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,'TP1 Door','{"x_m":-3.40,"y_m":0,"z_m":-1.00}'),
  ('c3000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001',1,'TP2 Back middle','{"x_m":-0.80,"y_m":0,"z_m":3.70}'),
  ('c3000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000001',1,'TP3 Back left','{"x_m":1.30,"y_m":0,"z_m":7.10}'),
  ('c3000000-0000-4000-8000-000000000004','c2000000-0000-4000-8000-000000000001',1,'TP4 Front left','{"x_m":5.10,"y_m":0,"z_m":4.50}'),
  ('c3000000-0000-4000-8000-000000000005','c2000000-0000-4000-8000-000000000001',1,'TP5 Front right','{"x_m":3.90,"y_m":0,"z_m":-2.00}'),
  ('c3000000-0000-4000-8000-000000000006','c2000000-0000-4000-8000-000000000001',1,'TP6 Center','{"x_m":1.30,"y_m":0,"z_m":1.90}'),
  ('c3000000-0000-4000-8000-000000000007','c2000000-0000-4000-8000-000000000001',1,'J1 Back aisle junction','{"x_m":-1.85,"y_m":0,"z_m":1.80}')
on conflict (node_id) do nothing;

-- Paths: TP1 to J1 to TP2 to TP3 to TP4 to TP5 and back to TP1 along the door wall aisle
-- (about 0.9 m wide), so the room has a full loop; TP6 in the middle links J1, TP5 and TP4.
-- All open and robot-allowed.
insert into public.path_segments
  (segment_id, map_version_id, graph_revision, label, start_node_id, end_node_id,
   direction, distance_m, geometry, availability, robot_access, last_state_revision, updated_at) values
  ('c4000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,'TP1 to J1',
   'c3000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000007',
   'bidirectional',3.200,'[{"x_m":-3.40,"y_m":0,"z_m":-1.00},{"x_m":-1.85,"y_m":0,"z_m":1.80}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001',1,'J1 to TP2',
   'c3000000-0000-4000-8000-000000000007','c3000000-0000-4000-8000-000000000002',
   'bidirectional',2.171,'[{"x_m":-1.85,"y_m":0,"z_m":1.80},{"x_m":-0.80,"y_m":0,"z_m":3.70}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000001',1,'J1 to TP6',
   'c3000000-0000-4000-8000-000000000007','c3000000-0000-4000-8000-000000000006',
   'bidirectional',3.152,'[{"x_m":-1.85,"y_m":0,"z_m":1.80},{"x_m":1.30,"y_m":0,"z_m":1.90}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000004','c2000000-0000-4000-8000-000000000001',1,'TP2 to TP3',
   'c3000000-0000-4000-8000-000000000002','c3000000-0000-4000-8000-000000000003',
   'bidirectional',4.071,'[{"x_m":-0.80,"y_m":0,"z_m":3.70},{"x_m":0.90,"y_m":0,"z_m":6.90},{"x_m":1.30,"y_m":0,"z_m":7.10}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000005','c2000000-0000-4000-8000-000000000001',1,'TP3 to TP4',
   'c3000000-0000-4000-8000-000000000003','c3000000-0000-4000-8000-000000000004',
   'bidirectional',4.735,'[{"x_m":1.30,"y_m":0,"z_m":7.10},{"x_m":2.80,"y_m":0,"z_m":6.70},{"x_m":5.10,"y_m":0,"z_m":4.50}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000006','c2000000-0000-4000-8000-000000000001',1,'TP4 to TP5',
   'c3000000-0000-4000-8000-000000000004','c3000000-0000-4000-8000-000000000005',
   'bidirectional',6.743,'[{"x_m":5.10,"y_m":0,"z_m":4.50},{"x_m":4.60,"y_m":0,"z_m":-1.00},{"x_m":3.90,"y_m":0,"z_m":-2.00}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000007','c2000000-0000-4000-8000-000000000001',1,'TP6 to TP5',
   'c3000000-0000-4000-8000-000000000006','c3000000-0000-4000-8000-000000000005',
   'bidirectional',5.340,'[{"x_m":1.30,"y_m":0,"z_m":1.90},{"x_m":3.40,"y_m":0,"z_m":0.80},{"x_m":3.30,"y_m":0,"z_m":-1.00},{"x_m":3.90,"y_m":0,"z_m":-2.00}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000008','c2000000-0000-4000-8000-000000000001',1,'TP6 to TP4',
   'c3000000-0000-4000-8000-000000000006','c3000000-0000-4000-8000-000000000004',
   'bidirectional',5.805,'[{"x_m":1.30,"y_m":0,"z_m":1.90},{"x_m":3.60,"y_m":0,"z_m":5.30},{"x_m":5.10,"y_m":0,"z_m":4.50}]','open','allowed',1,now()),
  ('c4000000-0000-4000-8000-000000000009','c2000000-0000-4000-8000-000000000001',1,'TP1 to TP5',
   'c3000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000005',
   'bidirectional',7.906,'[{"x_m":-3.40,"y_m":0,"z_m":-1.00},{"x_m":-2.30,"y_m":0,"z_m":-1.80},{"x_m":2.45,"y_m":0,"z_m":-2.85},{"x_m":3.90,"y_m":0,"z_m":-2.00}]','open','allowed',1,now())
on conflict (segment_id) do nothing;

insert into public.destinations
  (destination_id, site_id, map_version_id, graph_revision, node_id, name, description, is_active, updated_at) values
  ('c5000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000001','TP1 Door','Robot stop and test point TP1 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000002','TP2 Back middle','Robot stop and test point TP2 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000003','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000003','TP3 Back left','Robot stop and test point TP3 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000004','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000004','TP4 Front left','Robot stop and test point TP4 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000005','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000005','TP5 Front right','Robot stop and test point TP5 in SEIC 210',true,now()),
  ('c5000000-0000-4000-8000-000000000006','b1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',1,
   'c3000000-0000-4000-8000-000000000006','TP6 Center','Robot stop and test point TP6 in SEIC 210',true,now())
on conflict (destination_id) do nothing;

-- Test points at the robot's stops. Tape on Dec 3 (first check: back wall to front wall = 9.90 m):
--   TP1 Door: 1.21 m from the door wall, 1.51 m from the back wall
--   TP2 Back middle: 2.90 m from the back wall, 5.16 m from the window wall
--   TP3 Back left: 1.17 m from the window wall, 4.00 m straight from the TP2 mark
--   TP4 Front left: 1.14 m from the window wall, 1.50 m from the front wall
--   TP5 Front right: 1.02 m from the front wall, 4.69 m straight from the TP6 mark
--   TP6 Center: 4.52 m from the front wall, 5.44 m from the window wall
insert into public.test_points
  (test_point_id, map_version_id, label, purpose, reference_position, reference_method,
   reference_uncertainty_m, reference_is_verified, is_synthetic)
values
  ('c6000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'TP1 Door', 'evaluation',
   '{"x_m":-3.40,"y_m":0,"z_m":-1.00}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000001', 'TP2 Back middle', 'evaluation',
   '{"x_m":-0.80,"y_m":0,"z_m":3.70}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000003', 'c2000000-0000-4000-8000-000000000001', 'TP3 Back left', 'evaluation',
   '{"x_m":1.30,"y_m":0,"z_m":7.10}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000004', 'c2000000-0000-4000-8000-000000000001', 'TP4 Front left', 'evaluation',
   '{"x_m":5.10,"y_m":0,"z_m":4.50}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000005', 'c2000000-0000-4000-8000-000000000001', 'TP5 Front right', 'evaluation',
   '{"x_m":3.90,"y_m":0,"z_m":-2.00}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position on Dec 3, 2026', 0.15, true, false),
  ('c6000000-0000-4000-8000-000000000006', 'c2000000-0000-4000-8000-000000000001', 'TP6 Center', 'evaluation',
   '{"x_m":1.30,"y_m":0,"z_m":1.90}', 'Planned on the SEIC 210 v1 scan; floor mark taped to this position on Dec 3, 2026', 0.15, true, false)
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
