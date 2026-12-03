import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

type Member = {
  id: number;
  name: string;
  role: string;
  github_url: string | null;
};

const linkStyles = `
  text-[#1f5bff] dark:text-[#6b9bff]
  underline
`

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
    <main className="min-h-screen px-6 py-16">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-4xl font-bold text-[#1a2b4c] dark:text-[#a9c4ff]">Team 02</h1>
        <p className="mt-2 text-[#101828] dark:text-[#e6edf6]">CSC 648/848 — Section 06 — Fall 2026</p>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {team.map((m) => (
            <div key={m.id} className="border-l-4 border-[#1a2b4c] dark:border-[#a9c4ff] bg-[#b3c4e5] dark:bg-[#0b1220] p-6">
              <h2 className="text-lg font-semibold text-[#1a2b4c] dark:text-[#a9c4ff]">{m.name}</h2>
              <p className="mt-1 text-sm text-[#101828] dark:text-[#e6edf6]">{m.role}</p>
              <div className="mt-4 flex gap-4 text-sm">
                <Link href={"/about/" + m.name.split(' ')[0].toLowerCase()} className={linkStyles}>
                  Profile
                </Link>
                {m.github_url ? <a href={m.github_url} target="_blank" rel="noreferrer" className={linkStyles}>
                  GitHub
                </a> : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}