import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parsePublicCommandQuery, parseRobotCommand } from "@/lib/spatial/robotCommands";
import { runIdentity } from "@/lib/spatial/server/runAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bad = (reason: string, status = 422) => NextResponse.json({ reason }, { status });

// The public live map reads only pending commands on published demo maps.
export async function GET(request: Request) {
  const query = parsePublicCommandQuery(request.url);
  if ("reason" in query) return bad(query.reason);
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return bad("server not configured", 500);
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("m5_public_robot_command", {
    p_device_id: query.deviceId, p_map_version_id: query.mapVersionId,
  });
  if (error) return bad("could not read robot command", 500);
  return NextResponse.json({ command: data ?? null }, { headers: { "Cache-Control": "no-store" } });
}

// An operator assigns the robot phone's next test point. The database checks
// the signed-in user's site role and stores one pending command per device.
export async function POST(request: Request) {
  const identity = await runIdentity(request);
  if ("reason" in identity) return bad(identity.reason, identity.status);

  let body: unknown;
  try { body = await request.json(); } catch { return bad("body is not valid JSON"); }
  const target = parseRobotCommand(body);
  if ("reason" in target) return bad(target.reason);

  const { data, error } = await identity.db.rpc("m5_issue_robot_command", {
    p_device_id: target.deviceId, p_test_point_id: target.testPointId,
  });
  if (error?.code === "42501") return bad("operator or administrator role required", 403);
  if (error?.code === "23505") return bad("device has an open command on another map", 409);
  if (error?.code === "22023" || error?.code === "23514") return bad("invalid test point or destination");
  if (error || !data || typeof data !== "object") return bad("could not save robot command", 500);
  return NextResponse.json(data, { status: data.created === true ? 201 : 200 });
}
