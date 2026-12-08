import Link from "next/link";

const LINKS = [
  { href: "/live", label: "Live map" },
  { href: "/viewer", label: "3D viewer" },
  { href: "/health", label: "Health" },
  { href: "/data", label: "Data" },
  { href: "/operator", label: "Operator" },
  { href: "/about", label: "About" },
];

const linkStyle = "rounded-md px-3 py-2 text-sm font-medium text-[#44546a] transition hover:bg-[#eef3f9] hover:text-[#101828] focus-visible:outline-2 focus-visible:outline-[#1f5bff] dark:text-[#9fb0c6] dark:hover:bg-[#16243d] dark:hover:text-[#e6edf6]";

/** Top bar on every page (from the layout): name on the left, pages in the middle, Account on the right. */
export default function SiteNav() {
  return (
    <div className="border-b border-[#d5dee8] bg-white/80 backdrop-blur dark:border-[#1b2a40] dark:bg-[#0b1220]/80">
      <nav aria-label="Main" className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="text-xl font-bold tracking-tight text-[#1f5bff] dark:text-[#a9c4ff]">SpatialOS</Link>
        <ul className="order-3 flex w-full flex-wrap justify-center gap-1 md:order-2 md:w-auto">
          {LINKS.map((link) => (
            <li key={link.href}><Link href={link.href} className={linkStyle}>{link.label}</Link></li>
          ))}
        </ul>
        <Link href="/account" className="order-2 rounded-md border border-[#1f5bff] px-4 py-2 text-sm font-semibold text-[#1f5bff] transition hover:bg-[#1f5bff] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5bff] md:order-3 dark:border-[#a9c4ff] dark:text-[#a9c4ff] dark:hover:bg-[#a9c4ff] dark:hover:text-[#0b1220]">
          Account
        </Link>
      </nav>
    </div>
  );
}
