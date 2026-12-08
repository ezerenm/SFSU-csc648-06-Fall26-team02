"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { HEALTH_HEX, ROBOT_HEX, type HealthColor, type PilotPoint } from "@/lib/spatial/homePilot";

const PilotScene = dynamic(() => import("./PilotScene"), {
  ssr: false,
  loading: () => <p className="grid h-full place-items-center text-sm text-[#9fb0c6]">Loading the 3D room…</p>,
});
// three.js and the scan load after the page is on screen

function subscribe(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const usePrefersReducedMotion = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);

const LEGEND: { label: string; color: string; shape: "dot" | "line" }[] = [
  { label: "Green: trusted", color: HEALTH_HEX.green, shape: "dot" },
  { label: "Yellow: watch", color: HEALTH_HEX.yellow, shape: "dot" },
  { label: "Red: not trusted", color: HEALTH_HEX.red, shape: "dot" },
  { label: "Gray: not enough tries", color: HEALTH_HEX.gray, shape: "dot" },
  { label: "Simulated robot loop", color: ROBOT_HEX, shape: "line" },
];

export default function Hero({ points }: { points: PilotPoint[] }) {
  const reduced = usePrefersReducedMotion();
  const colors: Record<string, HealthColor> = Object.fromEntries(points.map((p) => [p.short, p.status]));

  return (
    <header className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-16">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-[#1f5bff] dark:text-[#a9c4ff]">
          Pilot test · SFSU SEIC 210 · Niantic Spatial VPS
        </p>
        <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-[#101828] dark:text-[#e6edf6] sm:text-5xl">
          Where can a robot trust its position indoors?
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-8 text-[#44546a] dark:text-[#9fb0c6]">
          SpatialOS tests Niantic&apos;s visual positioning at tape-measured points in a real room. A phone
          stands in for a delivery robot, so the robot that comes later knows where it can rely on its
          position, and where it can&apos;t.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/live" className="rounded-md bg-[#1f5bff] px-5 py-3 font-semibold text-white transition hover:bg-[#1648cc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5bff]">
            Watch the live pilot
          </Link>
          <Link href="/health" className="rounded-md border border-[#c9d4e0] px-5 py-3 font-semibold text-[#101828] transition hover:border-[#1f5bff] hover:text-[#1f5bff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5bff] dark:border-[#2a3d5a] dark:text-[#e6edf6] dark:hover:border-[#a9c4ff] dark:hover:text-[#a9c4ff]">
            See test point health
          </Link>
        </div>
      </div>

      <figure className="overflow-hidden rounded-xl border border-[#c9d4e0] bg-linear-to-b from-[#16243d] to-[#0b1220] shadow-xl shadow-[#345598]/20 dark:border-[#22344d]">
        <div className="aspect-[4/3] w-full" role="img"
          aria-label="3D model of room SEIC 210 cut at waist height. Four corner test points, A to D, stand as pillars in their health color, and an orange simulated robot walks its loop from A to D, pausing at each mark.">
          <PilotScene colors={colors} reducedMotion={reduced} />
        </div>
        <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#22344d] px-4 py-3 text-xs text-[#c3cfdd]">
          {LEGEND.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span className={item.shape === "dot" ? "inline-block h-2.5 w-2.5 rounded-full" : "inline-block h-1 w-4 rounded"} style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
          ))}
          <span className="ml-auto text-[#9fb0c6]">SEIC 210 scan, Dec 1. Drag to turn.</span>
        </figcaption>
      </figure>
    </header>
  );
}
