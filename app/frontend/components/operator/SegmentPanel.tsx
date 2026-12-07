"use client";

import { useState } from "react";
import type { PathSegment } from "@/lib/spatial/contracts";
import { describeSegmentState, type SegmentAction } from "@/lib/spatial/segmentChange";

type Props = {
  segments: PathSegment[];
  nodeName: (nodeId: string) => string;
  accessToken: string;
};

const buttonStyles = `
  px-2.5 py-1 width-fit cursor-pointer
  text-gray-200 dark:text-gray-800

  hover:text-white dark:hover:text-black
  hover:-translate-y-0.5
  transition duration-200 ease-out
	enabled:hover:cursor-pointer
`

//"px-2.5 py-1 text-xs font-semibold disabled:opacity-40";

// One row per path segment with the operator's buttons (R8.1, R8.2, R17.1).
// The list updates from the graph poll, so it shows what the database says, not what was clicked.
export default function SegmentPanel({ segments, nodeName, accessToken }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function send(segment: PathSegment, action: SegmentAction) {
    setBusyId(segment.segment_id);
    setMessage(null);
    try {
      const response = await fetch("/api/segments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ segment_id: segment.segment_id, action }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.reason ?? `Request failed (${response.status})`);
      setMessage(body.changed ? `${segment.label} saved. Maps update within 3 s.` : `${segment.label} was already like that.`);
    } catch (error) {
      setMessage(`Could not change ${segment.label}: ${(error as Error).message}`);
    } finally {
      setBusyId(null);
    }
  }

  const sorted = [...segments].sort((a, b) => a.label.localeCompare(b.label));
  return (
    <>
      {message && <p className="bg-[#8da6d8] dark:bg-[#0b1220] text-sm text-[#4d4d4d] dark:text-[#9fb0c6] px-3 py-2" role="status">{message}</p>}
      {!accessToken && <p className="bg-[#8da6d8] dark:bg-[#0b1220] text-sm text-[#345598] dark:text-[#a9c4ff] px-3 py-2">Sign in with an operator or administrator role to make changes.</p>}
      <ul className="space-y-2">
        {sorted.map((segment) => {
          const busy = busyId === segment.segment_id || !accessToken;
          const closed = segment.availability === "closed";
          const restricted = segment.robot_access === "restricted";
          return (
            <li key={segment.segment_id} className="border-l-4 border-[#345598] dark:border-[#a9c4ff] bg-[#b3c4e5] dark:bg-[#0b1220] p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold text-[#345598] dark:text-[#a9c4ff]">{segment.label}</span>
                <span className={"text-xs " + (
                  closed ? "text-[#990026] dark:text-[#ff668c]" : 
                  restricted ? "text-[#ad8200] dark:text-[#d8c079]" : 
                  "text-[#009926] dark:text-[#66ff99]"
                )}>
                  {describeSegmentState(segment)}
                </span>
              </div>
              <p className="text-[#4d4d4d] dark:text-[#9fb0c6] text-sm">
                {nodeName(segment.start_node_id)} to {nodeName(segment.end_node_id)} | {segment.distance_m.toFixed(1)} m
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {closed
                  ? <button type="button" disabled={busy} onClick={() => send(segment, "reopen")} className={buttonStyles + " bg-[#990026] dark:bg-[#ff668c] hover:bg-[#009926] dark:hover:bg-[#66ff99]"}>Closed</button>
                  : <button type="button" disabled={busy} onClick={() => send(segment, "close")} className={buttonStyles + " bg-[#009926] dark:bg-[#66ff99] hover:bg-[#990026] dark:hover:bg-[#ff668c]"}>Open</button>}
                {restricted
                  ? <button type="button" disabled={busy} onClick={() => send(segment, "allow_robots")} className={buttonStyles + " bg-[#ad8200] dark:bg-[#d8c079] hover:bg-[#345598] dark:hover:bg-[#a9c4ff]"}>Robots Restricted</button>
                  : <button type="button" disabled={busy} onClick={() => send(segment, "humans_only")} className={buttonStyles + " bg-[#345598] dark:bg-[#a9c4ff] hover:bg-[#ad8200] dark:hover:bg-[#d8c079]"}>Robots Allowed</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
