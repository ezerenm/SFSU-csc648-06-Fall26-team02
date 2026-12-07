import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { parseDeviceId } from "@/lib/spatial/robotCommands";
import { deviceTokenOk } from "@/lib/spatial/server/deviceToken";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bad = (reason: string, status = 422) => NextResponse.json({ reason }, { status });

// The robot phone polls with the same device token used by /api/poses.
export async function GET(request: Request) {
  if (!deviceTokenOk(request.headers.get("x-device-token"))) return bad("bad token", 401);
  const device = parseDeviceId(new URL(request.url).searchParams.get("device_id"));
  if ("reason" in device) return bad(device.reason);

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return bad("server not configured", 500);
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("m5_current_robot_command", { p_device_id: device.deviceId });
  if (error) return bad("could not read robot command", 500);
  return NextResponse.json({ command: data ?? null }, { headers: { "Cache-Control": "no-store" } });
}
