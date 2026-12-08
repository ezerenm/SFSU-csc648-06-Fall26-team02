import AboutFooter from "@/components/ui/about-footer";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

const buttonStyles = `
  flex items-center
  border-l-6 border-[#1f5bff] dark:border-[#a9c4ff] 
  bg-transparent bg-linear-135
  from-[#f3f6f9] dark:from-[#274072]
  hover:from-[#99B3CC] dark:hover:from-[#416BBE]
  text-[120%] font-semibold text-[#1f5bff] dark:text-[#a9c4ff] 
  mx-4 my-2 px-5 pr-20 py-3 w-2/3 max-w-full h-1/8
  hover:w-7/8 hover:translate-x-1
  hover:cursor-pointer
  transition duration-200 ease-out
`;

export default function Dashboard() {
  return (
    <>
      {/* <UserHeader username="User" role="User" /> */}
      <main className="flex-1 flex flex-col gap-8 px-4 py-12 sm:px-6 md:py-16">
        <p className="text-5xl font-bold tracking-tight text-[#1f5bff] dark:text-[#a9c4ff] sm:text-6xl cursor-default">
          SpatialOS Dashboard
        </p>
        <hr className="border-[#d5dee8] dark:border-[#1b2a40] border-4 w-full" />
        <div className="flex flex-row justify-between">
          <div className="mt-8 flex flex-col gap-3 min-h-[67dvh] pr-4 min-w-1/3 w-1/2">
            <Link href="/live" className={`${buttonStyles}`}>Live Navigation</Link>
            <Link href="/viewer" className={`${buttonStyles}`}>3D Viewer</Link>
            <Link href="/health" className={`${buttonStyles}`}>Localization Health</Link>
            <Link href="/data" className={`${buttonStyles}`}>Data Browser</Link>
            <hr className="border-[#d5dee8] dark:border-[#1b2a40] border-2" />
            <Link href="/account" className={`${buttonStyles}`}>
              Operator Sign-In
            </Link>
          </div>
        </div>
      </main>
      <AboutFooter />
    </>
  );
}
