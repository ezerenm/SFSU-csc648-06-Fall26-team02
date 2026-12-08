const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseDeviceId(value: unknown): { deviceId: string } | { reason: string } {
  if (typeof value !== "string" || value.trim().length < 1 || value.trim().length > 120) {
    return { reason: "device_id must be 1-120 characters" };
  }
  return { deviceId: value.trim() };
}

export function parseRobotCommand(body: unknown):
  | { deviceId: string; testPointId: string }
  | { reason: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { reason: "body must be an object" };
  const fields = body as Record<string, unknown>;
  const device = parseDeviceId(fields.device_id);
  if ("reason" in device) return device;
  if (typeof fields.test_point_id !== "string" || !UUID.test(fields.test_point_id)) {
    return { reason: "test_point_id must be a uuid" };
  }
  return { deviceId: device.deviceId, testPointId: fields.test_point_id };
}

export function parsePublicCommandQuery(url: string):
  | { deviceId: string; mapVersionId: string }
  | { reason: string } {
  const params = new URL(url).searchParams;
  const device = parseDeviceId(params.get("device_id"));
  if ("reason" in device) return device;
  const mapVersionId = params.get("map_version_id");
  if (!mapVersionId || !UUID.test(mapVersionId)) return { reason: "map_version_id must be a uuid" };
  return { deviceId: device.deviceId, mapVersionId };
}
