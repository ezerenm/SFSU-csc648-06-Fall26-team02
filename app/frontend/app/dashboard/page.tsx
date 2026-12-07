import AboutFooter from "@/components/ui/about-footer";
import Link from "next/link";

const buttonStyles = `
  flex items-center
  border-l-6 border-[#345598] dark:border-[#a9c4ff] 
  bg-transparent bg-linear-135
  from-[#8da6d8] dark:from-[#274072]
  hover:from-[#6788cb] dark:hover:from-[#345598]
  text-[120%] font-semibold text-[#345598] dark:text-[#a9c4ff] 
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
        <h1 className="text-5xl font-bold tracking-tight text-[#345598] dark:text-[#a9c4ff] sm:text-6xl cursor-default">
          SpatialOS Dashboard
        </h1>
        <hr className="border-[#6f91c3] dark:border-[#1b2a40] border-4 w-full" />
        <div className="flex flex-row justify-between">
          <div className="mt-8 flex flex-col gap-3 min-h-[67dvh] pr-4 min-w-1/3 w-1/2">
            <Link href="/live" className={`${buttonStyles}`}>Live Navigation</Link>
            <Link href="/viewer" className={`${buttonStyles}`}>3D Viewer</Link>
            <Link href="/health" className={`${buttonStyles}`}>Localization Health</Link>
            <Link href="/data" className={`${buttonStyles}`}>Data Browser</Link>
            <hr className="border-[#6f91c3] dark:border-[#1b2a40] border-2" />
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
