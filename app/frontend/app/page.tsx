import Link from "next/link";
import HomePilot from "@/components/home/HomePilot";
import AboutFooter from "@/components/ui/about-footer";
import TeamGlance from "@/components/team/TeamGlance";

const steps = [
  { title: "Scan the room once", body: "A Scaniverse scan becomes a map Niantic VPS can recognize, and the 3D model shown above." },
  { title: "Send the robot to a test point", body: "An operator clicks Go to B. The robot phone shows the target and walks there along its route." },
  { title: "Collect on the way", body: "Every position the phone sends is saved as a trail on the live map, with how far it is off route and how fresh the data is." },
  { title: "Measure at the mark", body: "At the test point the phone records a try. The server measures the error against the tape mark and updates the color. Gemini explains the results, with every number checked." },
];

const terms: { term: string; body: string; list?: string[] }[] = [
  { term: "Test point", body: "A mark taped on the floor at a measured spot. The phone is placed on the mark, so its true position is known." },
  { term: "Localization try", body: "One attempt to find the phone with Niantic VPS. It ends as localized, timed out (no position in 30 s), or cancelled." },
  { term: "Error", body: "The distance between where VPS puts the phone and the tape mark. This is the accuracy number." },
  {
    term: "Health color", body: "Each test point gets one color from its tries:",
    list: [
      "Green: 80% or more localized, median error 1 m or less",
      "Yellow: in between",
      "Red: under 60% localized, or median error over 1.5 m",
      "Gray: not enough tries yet (10 tries, 5 measured errors)",
    ],
  },
  { term: "Simulated robot", body: "A phone carried along the robot's route. There is no real robot yet; the phone collects the same data a robot would." },
  { term: "Off route and delay", body: "Off route: how far the robot is from its planned route. Delay: the time from the phone taking a position to the server saving it." },
];

const pages = [
  { href: "/live", title: "Live map", body: "Watch the robot phone live: its route, trail, distance off route, delay, and arrival error." },
  { href: "/viewer", title: "3D viewer", body: "The scanned room in 3D with paths, destinations, and routes." },
  { href: "/health", title: "Localization health", body: "Charts and colors per test point, plus Explain with AI." },
  { href: "/data", title: "Data browser", body: "Search every try, path segment, and destination." },
  { href: "/operator", title: "Operator", body: "Send the robot to a test point, close paths, and review failures." },
  { href: "/about", title: "About the team", body: "CSC 648 Team 02 at San Francisco State University." },
];

const heading = "text-3xl font-bold tracking-tight text-[#101828] dark:text-[#e6edf6]";
const muted = "text-[#44546a] dark:text-[#9fb0c6]";
const card = "rounded-xl border border-[#d5dee8] bg-white p-5 shadow-sm dark:border-[#1b2a40] dark:bg-[#0f1a2e]";

export default function Home() {
  return (
    <>
      <main className="w-full bg-[#f6f8fb] dark:bg-[#0b1220]">
        <HomePilot />

        <section aria-labelledby="how-title" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <h2 id="how-title" className={heading}>How the pilot works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className={card}>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#1f5bff] text-sm font-bold text-white">{index + 1}</span>
                <h3 className="mt-4 text-lg font-semibold text-[#101828] dark:text-[#e6edf6]">{step.title}</h3>
                <p className={"mt-2 text-sm leading-6 " + muted}>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="terms-title" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <h2 id="terms-title" className={heading}>Key terms</h2>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {terms.map((item) => (
              <div key={item.term} className={card}>
                <dt className="font-semibold text-[#1f5bff] dark:text-[#a9c4ff]">{item.term}</dt>
                <dd className={"mt-2 text-sm leading-6 " + muted}>
                  {item.body}
                  {item.list && (
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {item.list.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="team-title" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="team-title" className={heading}>The team</h2>
            <Link href="/about" className="font-semibold text-[#1f5bff] underline-offset-4 hover:underline dark:text-[#a9c4ff]">Meet the team</Link>
          </div>
          <p className={"mt-2 " + muted}>CSC 648 Team 02, Section 06, San Francisco State University, Fall 2026.</p>
          <TeamGlance />
        </section>

        <section aria-labelledby="explore-title" className="mx-auto w-full max-w-6xl px-4 pb-16 pt-12 sm:px-6">
          <h2 id="explore-title" className={heading}>Explore</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((page) => (
              <li key={page.href}>
                <Link href={page.href} className={card + " group block h-full transition hover:-translate-y-0.5 hover:border-[#1f5bff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5bff] dark:hover:border-[#a9c4ff]"}>
                  <span className="text-lg font-semibold text-[#101828] group-hover:text-[#1f5bff] dark:text-[#e6edf6] dark:group-hover:text-[#a9c4ff]">{page.title}</span>
                  <span className={"mt-2 block text-sm leading-6 " + muted}>{page.body}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <AboutFooter />
    </>
  );
}
