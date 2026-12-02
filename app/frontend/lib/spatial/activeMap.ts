// Which scanned room the live pages show. One place to switch rooms instead of a map id
// hardcoded in every page. Author: Sumit, Dec 2 2026

/** A scanned room the web app can show: its database ids plus the 3D files for the viewer. */
export type DemoMap = {
  /** Site row in the database (roles are per site). */
  siteId: string;
  /** Map version row: the graph, test points and poses all hang off this id. */
  mapVersionId: string;
  /** Name shown in map pickers. */
  label: string;
  /** Mesh in /public/models, already in the same VPS frame as the graph. */
  modelUrl: string;
  /** Gaussian splat in /public/models; the viewer falls back to the mesh if it fails to load. */
  splatUrl: string;
  /** Floor height in the map frame. Graph nodes are stored at y = 0, so the viewer moves them down to here. */
  floorY: number;
};

/** HSS 349 v3 (scanned Nov 5, 2026). M2 to M4 data lives here. */
export const HSS349_V3: DemoMap = {
  siteId: "b1000000-0000-4000-8000-000000000001",
  mapVersionId: "b2000000-0000-4000-8000-000000000001",
  label: "SFSU HSS 349 (real scan)",
  modelUrl: "/models/hss349-v3.glb",
  splatUrl: "/models/hss349-v3.spz",
  floorY: -1.51,
};

/**
 * SEIC 210 v1 (scanned Dec 1, 2026), the M5 Demo Day room. Same site as HSS 349 so the
 * existing operator and administrator roles still apply. Floor height from the scan.
 */
export const SEIC210_V1: DemoMap = {
  siteId: "b1000000-0000-4000-8000-000000000001",
  mapVersionId: "c2000000-0000-4000-8000-000000000001",
  label: "SFSU SEIC 210 (real scan)",
  modelUrl: "/models/seic210-v1.glb",
  splatUrl: "/models/seic210-v1.spz",
  floorY: -1.36,
};

/** The room /live, /operator and /viewer show. Change this one line to switch rooms. */
export const ACTIVE_MAP: DemoMap = SEIC210_V1;
