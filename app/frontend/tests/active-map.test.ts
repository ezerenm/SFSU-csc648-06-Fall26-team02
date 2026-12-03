import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ACTIVE_MAP, HSS349_V3, SEIC210_V1 } from "../lib/spatial/activeMap";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("Demo Day uses the SEIC 210 map", () => {
  assert.equal(ACTIVE_MAP, SEIC210_V1);
  assert.equal(ACTIVE_MAP.mapVersionId, "c2000000-0000-4000-8000-000000000001");
});

test("both rooms share one site so operator roles carry over", () => {
  assert.equal(SEIC210_V1.siteId, HSS349_V3.siteId);
  assert.notEqual(SEIC210_V1.mapVersionId, HSS349_V3.mapVersionId);
});

test("map ids are valid UUIDs and floors sit below the phone origin", () => {
  for (const map of [HSS349_V3, SEIC210_V1]) {
    assert.match(map.siteId, UUID);
    assert.match(map.mapVersionId, UUID);
    assert.ok(map.floorY < 0 && map.floorY > -3, `${map.label} floorY`);
  }
});

test("each room's mesh is in public/models", () => {
  for (const map of [HSS349_V3, SEIC210_V1]) {
    assert.ok(existsSync(join(process.cwd(), "public", map.modelUrl)), map.modelUrl);
  }
});
