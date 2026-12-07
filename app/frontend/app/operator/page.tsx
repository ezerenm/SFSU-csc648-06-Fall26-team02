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

const signinStyles = `
  px-3 py-2 pr-[50%] width-fit cursor-pointer
  text-sm text-[#345598] dark:text-[#a9c4ff] text-left
	bg-transparent bg-linear-135
	from-[#8da6d8] dark:from-[#274072]
	hover:from-[#6788cb] dark:hover:from-[#345598]
  transition duration-200 ease-in
  disabled:opacity-50
`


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
    <>
      <main className="mx-auto w-full max-w-6xl p-4">
        <h1 className="text-5xl font-bold tracking-tight text-[#345598] dark:text-[#a9c4ff] sm:text-6xl cursor-default">
          Operator
        </h1>
        <p className="mt-5 max-w-lg text-lg leading-8 text-[#4d4d4d] dark:text-[#9fb0c6]">
          {graph ? graph.site.name + " | " + graph.map_version.version_label
            : graphError ? "Couldn't load the map: " + graphError : "Loading map..."}
        </p>
        
        <hr className="border-[#6f91c3] dark:border-[#1b2a40] border-4 w-full" />

        {liveError && 
          <p className="mt-2 bg-[#8da6d8] dark:bg-[#0b1220] px-3 py-2 text-sm font-bold text-[#990026] dark:text-[#ff668c]">
            Could not read live data: {liveError}
          </p>
        }
        {change && 
          <p className="mt-2 bg-[#8da6d8] dark:bg-[#0b1220] px-3 py-2 text-sm text-[#4d4d4d] dark:text-[#9fb0c6]">
            <b>Changed:</b> 
            <i>{change}</i>
          </p>
        }

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_22rem] min-h-[67dvh] max-h-full">
          <section aria-label="Live map" className="min-w-0">
            {graph && <LiveMap graph={graph} phones={listPhones(phones)} nowMs={nowMs} />}
          </section>

          <section aria-label="Path segments" className="space-y-3">
            {authReady && !session && 
              <p className={signinStyles}>
                <Link href="/account" className="underline">Sign in</Link> 
                &nbsp;to change segments.
              </p>
            }
            {authReady && session && !mayChangeSegments && 
              <p className="mt-2 bg-[#8da6d8] dark:bg-[#0b1220] px-3 py-2 text-sm font-bold text-[#990026] dark:text-[#ff668c]"> 
                Your account does not have an operator or administrator role for this site.
              </p>
            }
            {graph && <RobotGoToPanel mapVersionId={MAP_VERSION_ID} testPoints={graph.test_points}
              robotDeviceId={robotDeviceForGoTo} accessToken={mayChangeSegments ? session?.access_token ?? "" : ""} />}
            <h2 className="font-semibold text-[#4d4d4d] dark:text-[#9fb0c6]">Path segments</h2>
            {graph && <SegmentPanel segments={graph.segments} nodeName={nodeName}
              accessToken={mayChangeSegments ? session?.access_token ?? "" : ""} />}
          </section>
        </div>
      </main>
      <AboutFooter />
    </>
  );
}
