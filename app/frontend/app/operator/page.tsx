"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import LiveMap from "@/components/live/LiveMap";
import { useGraph } from "@/components/live/useGraph";
import { useLivePhones } from "@/components/live/useLivePhones";
import SegmentPanel from "@/components/operator/SegmentPanel";
import RobotGoToPanel from "@/components/operator/RobotGoToPanel";
// R5.6 go to next point panel
import { pickRobotPhone } from "@/lib/spatial/robotRoute";
// R5.6 which phone is the robot
import { listPhones } from "@/lib/spatial/livePhones";
import { placeNamer, placesFor } from "@/lib/spatial/places";
import { supabaseBrowser } from "@/lib/spatial/supabaseBrowser";
import { ACTIVE_MAP } from "@/lib/spatial/activeMap";
import AboutFooter from "@/components/ui/about-footer";

const MAP_VERSION_ID = ACTIVE_MAP.mapVersionId;

// Operator screen: watch every phone live and change path segments (R8.1, R8.2, R17.1, R19).
export default function OperatorPage() {
  const { graph, graphError, lastChange } = useGraph(MAP_VERSION_ID);
  const { phones, nowMs, liveError } = useLivePhones(MAP_VERSION_ID);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    void supabaseBrowser.auth.getSession().then(({ data }) => {
      if (active) { setRole(null); setSession(data.session); setAuthReady(true); }
    });
    const { data: { subscription } } = supabaseBrowser.auth.onAuthStateChange((_event, current) => {
      if (active) { setRole(null); setSession(current); setAuthReady(true); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void supabaseBrowser.from("site_memberships")
      .select("role").eq("site_id", ACTIVE_MAP.siteId)
      .eq("user_id", session.user.id).eq("is_active", true).maybeSingle()
      .then(({ data }) => { if (active) setRole(data?.role ?? null); });
    return () => { active = false; };
  }, [session]);

  const mayChangeSegments = role === "operator" || role === "administrator";

  const robotPhoneForGoTo = pickRobotPhone(phones);
  // R5.6 robot proxy phone

  let robotDeviceForGoTo: string | null = null;
  // R5.6 the robot phone's device id for the go to command

  if (robotPhoneForGoTo !== null) {

    robotDeviceForGoTo = robotPhoneForGoTo.deviceId;

  }

  const nodeName = useMemo(
    () => placeNamer(placesFor(graph?.nodes ?? [], (graph?.destinations ?? []).filter((d) => d.is_active))),
    [graph],
  );
  const change = lastChange && lastChange.messages.length > 0 && nowMs - lastChange.at < 20000
    ? lastChange.messages.join(", ") : null;

  return (
    <div className="min-h-screen w-full bg-[#0b1220] text-white">
      <main className="mx-auto w-full max-w-6xl p-4">
        <h1 className="text-xl font-semibold">Operator</h1>
        <p className="text-xs text-purple-200">
          {graph ? graph.site.name + " . " + graph.map_version.version_label
            : graphError ? "Couldn't load the map: " + graphError : "Loading map..."}
        </p>
        {liveError && <p className="mt-2 text-sm text-red-300">Could not read live data: {liveError}</p>}
        {change && <p className="mt-2 rounded-md bg-yellow-400 px-3 py-2 text-sm font-semibold text-gray-900">Changed: {change}</p>}

        {!authReady && <p className="mt-6 text-sm text-purple-200">Checking sign-in...</p>}

        {authReady && !session && (
          <section aria-labelledby="signin-title" className="mx-auto mt-16 max-w-md rounded-xl border border-[#1b2a40] bg-[#0f1a2e] p-8 text-center">
            {/* operators only: no map or controls before sign-in */}
            <h2 id="signin-title" className="text-2xl font-semibold">Sign in to use the operator page</h2>
            <p className="mt-3 text-sm leading-6 text-[#9fb0c6]">
              The operator page sends the robot to test points and closes or reopens paths, so it needs an operator or administrator account.
            </p>
            <Link href="/account" className="mt-6 inline-block rounded-md bg-[#1f5bff] px-5 py-3 font-semibold text-white hover:bg-[#1648cc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5bff]">
              Sign in
            </Link>
            <p className="mt-4 text-sm text-[#9fb0c6]">
              Just watching? Open the <Link href="/live" className="underline underline-offset-4 hover:text-white">live map</Link>.
            </p>
          </section>
        )}

        {authReady && session && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_22rem]">
          <section aria-label="Live map" className="min-w-0">
            {graph && <LiveMap graph={graph} phones={listPhones(phones)} nowMs={nowMs} />}
          </section>

          <section aria-label="Path segments" className="space-y-3">
            {authReady && session && !mayChangeSegments
              && <p>Your account does not have an operator or administrator role for this site.</p>}
            {graph && <RobotGoToPanel mapVersionId={MAP_VERSION_ID} testPoints={graph.test_points}
              robotDeviceId={robotDeviceForGoTo} accessToken={mayChangeSegments ? session?.access_token ?? "" : ""} />}
            <h2 className="font-semibold">Path segments</h2>
            {graph && <SegmentPanel segments={graph.segments} nodeName={nodeName}
              accessToken={mayChangeSegments ? session?.access_token ?? "" : ""} />}
          </section>
        </div>
        )}
      </main>
      <AboutFooter />
    </div>
  );
}
