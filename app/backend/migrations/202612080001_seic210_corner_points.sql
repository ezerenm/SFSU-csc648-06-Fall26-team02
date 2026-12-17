-- SEIC 210: four corner test points A to D (Dec 8, 2026, before Demo Day).
-- The pilot now uses only the corner marks, with the letters from the original sketch:
--   A Front right (was TP5), B Front left (was TP4), C Back left (was TP3), D Door (was TP1).
-- TP2 Back middle and TP6 Center stop being test points (purpose 'alignment', so /health and the
-- Go to list skip them); their tries stay in the database. Their nodes stay as path corners.
-- Destinations keep the same names as their test points: the robot command matches by name.
-- Positions and IDs do not change, so every earlier try still belongs to the same floor mark.

begin;

-- test points
update public.test_points set label = 'A Front right' where test_point_id = 'c6000000-0000-4000-8000-000000000005';
update public.test_points set label = 'B Front left'  where test_point_id = 'c6000000-0000-4000-8000-000000000004';
update public.test_points set label = 'C Back left'   where test_point_id = 'c6000000-0000-4000-8000-000000000003';
update public.test_points set label = 'D Door'        where test_point_id = 'c6000000-0000-4000-8000-000000000001';
update public.test_points set purpose = 'alignment'
  where test_point_id in ('c6000000-0000-4000-8000-000000000002', 'c6000000-0000-4000-8000-000000000006');

-- destinations (same names as the test points)
update public.destinations set name = 'A Front right', description = 'Robot stop and corner test point A in SEIC 210', updated_at = now()
  where destination_id = 'c5000000-0000-4000-8000-000000000005';
update public.destinations set name = 'B Front left', description = 'Robot stop and corner test point B in SEIC 210', updated_at = now()
  where destination_id = 'c5000000-0000-4000-8000-000000000004';
update public.destinations set name = 'C Back left', description = 'Robot stop and corner test point C in SEIC 210', updated_at = now()
  where destination_id = 'c5000000-0000-4000-8000-000000000003';
update public.destinations set name = 'D Door', description = 'Robot stop and corner test point D in SEIC 210', updated_at = now()
  where destination_id = 'c5000000-0000-4000-8000-000000000001';
update public.destinations set is_active = false, updated_at = now()
  where destination_id in ('c5000000-0000-4000-8000-000000000002', 'c5000000-0000-4000-8000-000000000006');

-- graph nodes (labels on the 2D and 3D maps)
update public.graph_nodes set label = 'A Front right' where node_id = 'c3000000-0000-4000-8000-000000000005';
update public.graph_nodes set label = 'B Front left'  where node_id = 'c3000000-0000-4000-8000-000000000004';
update public.graph_nodes set label = 'C Back left'   where node_id = 'c3000000-0000-4000-8000-000000000003';
update public.graph_nodes set label = 'D Door'        where node_id = 'c3000000-0000-4000-8000-000000000001';
update public.graph_nodes set label = 'Back middle'   where node_id = 'c3000000-0000-4000-8000-000000000002';
update public.graph_nodes set label = 'Center'        where node_id = 'c3000000-0000-4000-8000-000000000006';

-- path segment names ("TP1 to J1" becomes "D to J1")
update public.path_segments set label =
  regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(label,
    '\mTP1\M', 'D', 'g'), '\mTP3\M', 'C', 'g'), '\mTP4\M', 'B', 'g'), '\mTP5\M', 'A', 'g'),
    '\mTP2\M', 'Back middle', 'g'), '\mTP6\M', 'Center', 'g')
  where map_version_id = 'c2000000-0000-4000-8000-000000000001' and label ~ '\mTP[1-6]\M';

-- check before committing: 4 evaluation points A to D, each with an active destination of the same name
do $$
declare n integer;
begin
  select count(*) into n from public.test_points t
    join public.destinations d on d.map_version_id = t.map_version_id and d.name = t.label and d.is_active
    where t.map_version_id = 'c2000000-0000-4000-8000-000000000001' and t.purpose = 'evaluation';
  if n <> 4 then raise exception 'Expected 4 corner test points with destinations, found %', n; end if;
end $$;

commit;

-- What it should look like afterwards (run on its own):
-- select t.label, t.purpose, d.name, d.is_active from public.test_points t
--   left join public.destinations d on d.destination_id = replace(t.test_point_id::text, 'c6', 'c5')::uuid
--   where t.map_version_id = 'c2000000-0000-4000-8000-000000000001' order by t.label;
