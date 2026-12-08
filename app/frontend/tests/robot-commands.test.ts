import assert from "node:assert/strict";
import test from "node:test";
import { parseDeviceId, parsePublicCommandQuery, parseRobotCommand } from "../lib/spatial/robotCommands";

const point = "c6000000-0000-4000-8000-000000000002";

test("accepts a phone and target test point, trimming device whitespace", () => {
  assert.deepEqual(parseRobotCommand({ device_id: " robot-phone ", test_point_id: point }), {
    deviceId: "robot-phone", testPointId: point,
  });
});

test("rejects malformed or missing command targets", () => {
  assert.ok("reason" in parseRobotCommand(null));
  assert.ok("reason" in parseRobotCommand({ device_id: " ", test_point_id: point }));
  assert.ok("reason" in parseRobotCommand({ device_id: "robot-phone", test_point_id: "TP2" }));
  assert.ok("reason" in parseDeviceId("x".repeat(121)));
});

test("public target lookup needs a device and a map", () => {
  assert.deepEqual(parsePublicCommandQuery(
    `https://example.test/api/robot-commands?device_id=robot-phone&map_version_id=${point}`),
  { deviceId: "robot-phone", mapVersionId: point });
  assert.ok("reason" in parsePublicCommandQuery(
    "https://example.test/api/robot-commands?device_id=robot-phone"));
});
