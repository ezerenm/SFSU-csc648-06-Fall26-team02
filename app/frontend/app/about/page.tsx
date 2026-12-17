import Image from 'next/image';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import AboutFooter from '@/components/ui/about-footer';
import { profileSlug, TEAM_PHOTO_POSITION, TEAM_PHOTOS } from '@/components/team/teamPhotos';
import type { Metadata } from "next";

export const metadata: Metadata = { title: "About the team" };

type Member = {
  id: number;
  name: string;
  role: string;
  github_url: string | null;
};

async function getTeam(): Promise<Member[]> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { data } = await supabase.from('team_members').select('*').order('id');
  return data ?? [];
}

export default async function AboutPage() {
  const team = await getTeam();

  return (
    <>
      <main className="min-h-screen bg-[#0b1220] px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-4xl font-bold text-[#e6edf6]">Team 02</h1>
          <p className="mt-2 text-[#9fb0c6]">CSC 648/848, Section 06, Fall 2026, San Francisco State University</p>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((m) => {
              const slug = profileSlug(m.name);
              const photo = TEAM_PHOTOS[slug];
              return (
                <div key={m.id} className="flex items-center gap-4 rounded-xl border border-[#1b2a40] bg-[#0f1a2e] p-6">
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#22344d] bg-[#16243d]">
                    {photo
                      ? <Image src={photo} alt={'Photo of ' + m.name} fill sizes="64px" className="object-cover" style={{ objectPosition: TEAM_PHOTO_POSITION[slug] }} />
                      : <span className="grid h-full place-items-center text-xl font-bold text-[#a9c4ff]">{m.name[0]}</span>}
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-[#e6edf6]">{m.name}</h2>
                    <p className="mt-1 text-sm text-[#9fb0c6]">{m.role}</p>
                    <div className="mt-3 flex gap-4 text-sm">
                      <Link href={'/about/' + slug} className="text-[#a9c4ff] hover:underline">Profile</Link>
                      {m.github_url ? <a href={m.github_url} target="_blank" rel="noreferrer" className="text-[#a9c4ff] hover:underline">GitHub</a> : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
      <AboutFooter />
    </>
  );
}
