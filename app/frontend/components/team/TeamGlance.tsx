"use client";

// Home page: the six team members at a glance, linking to their own pages.

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { profileSlug, TEAM_PHOTO_POSITION, TEAM_PHOTOS } from "./teamPhotos";

type Member = { id: number; name: string; role: string };

const FALLBACK: Member[] = ["Sumit", "Daksh", "Noah", "Calvin", "Ezeren", "Tyler"].map((name, id) => ({ id, name, role: "" }));
// shown until /api/team answers, or if it fails

export default function TeamGlance() {
  const [team, setTeam] = useState<Member[]>(FALLBACK);

  useEffect(() => {
    let stopped = false;
    fetch("/api/team")
      .then((response) => (response.ok ? response.json() : null))
      .then((rows: Member[] | null) => { if (!stopped && Array.isArray(rows) && rows.length > 0) setTeam(rows); })
      .catch(() => {});
    return () => { stopped = true; };
  }, []);

  return (
    <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {team.map((member) => {
        const slug = profileSlug(member.name);
        const photo = TEAM_PHOTOS[slug];
        return (
          <li key={member.id}>
            <Link href={"/about/" + slug}
              className="group flex h-full flex-col items-center rounded-xl border border-[#1b2a40] bg-[#0f1a2e] p-4 text-center transition hover:-translate-y-0.5 hover:border-[#a9c4ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5bff]">
              <span className="relative h-16 w-16 overflow-hidden rounded-full border-2 border-[#22344d] bg-[#16243d] group-hover:border-[#a9c4ff]">
                {photo
                  ? <Image src={photo} alt="" fill sizes="64px" className="object-cover" style={{ objectPosition: TEAM_PHOTO_POSITION[slug] }} />
                  : <span className="grid h-full place-items-center text-xl font-bold text-[#a9c4ff]">{member.name[0]}</span>}
              </span>
              <span className="mt-3 font-semibold text-[#e6edf6]">{member.name}</span>
              {member.role && <span className="mt-1 text-xs leading-5 text-[#9fb0c6]">{member.role}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
