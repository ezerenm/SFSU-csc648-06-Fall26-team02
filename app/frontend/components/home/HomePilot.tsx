"use client";

// The live part of the home page: the hero with the 3D room and the results cards
// share one read of /api/health.

import Hero from "./Hero";
import PilotResults from "./PilotResults";
import { useHomeHealth } from "./useHomeHealth";

export default function HomePilot() {
  const { points, loaded, error } = useHomeHealth();
  return (
    <>
      <Hero points={points} />
      <PilotResults points={points} loaded={loaded} error={error} />
    </>
  );
}
