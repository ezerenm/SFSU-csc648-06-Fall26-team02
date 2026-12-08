// IMPORTS --------------------------------------------------------------------

import RoutePlanner from '@/components/viewer/RoutePlanner';
import type { Metadata } from "next";

export const metadata: Metadata = { title: "3D viewer" };
// borrows the 3D viewer and control pannel

// ----------------------------------------------------------------------------

export default function ViewerPage() {
    // page that next.js shows when viewwer is visited

    return (

        <main className="h-[calc(100dvh-61px)] w-full"> 

        <RoutePlanner />

        </main>

    );
        
    }
