import DataExplorer from "@/components/home/DataExplorer";
import AboutFooter from "@/components/ui/about-footer";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Data browser" };

export default function DataPage() {
    return (
        <>
            <main>
                <DataExplorer />
            </main>
            <AboutFooter />
        </>

    )
}