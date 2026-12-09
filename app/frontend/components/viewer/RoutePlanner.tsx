'use client';

// IMPORTS --------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react';

import SceneViewer, { type ModelStatus } from './SceneViewer';
// 3d viewer

import type { PhoneDot } from '@/lib/spatial/phoneDots';
import type { Xz } from '@/lib/spatial/liveRoute';
// one dot per live phone

import type { Profile, RouteRequest, RouteResponse, RouteStep} from '@/lib/spatial/contracts';
// the real API data types

import { formatMeters, placeNamer, placesFor } from '@/lib/spatial/places';
// same place names, order, and distance format as /live

import { useGraph } from '@/components/live/useGraph';
// R8.3 the graph, refreshing every 3 seconds so the path changes show without reloading

import { pathStateKey } from '@/lib/spatial/pathState';
// R8.3 key for segment closing/reopening/restrict

import { ACTIVE_MAP } from '@/lib/spatial/activeMap';
// which scanned room to show, with its 3d files and floor height

// ----------------------------------------------------------------------------

// SETTINGS -------------------------------------------------------------------

const MAP_VERSION_ID = ACTIVE_MAP.mapVersionId;
// same map /live and /operator use (set in lib/spatial/activeMap.ts)

const MODEL_URL = ACTIVE_MAP.modelUrl;
// mesh with 2048px textures so phones don't run out of GPU memory
// the mesh is already in the same VPS frame as the graph nodes, so no alignment transform

const SPLAT_URL = ACTIVE_MAP.splatUrl;
// Gaussian splat of the same room

const FLOOR_Y = ACTIVE_MAP.floorY;
// floor height in the map frame, measured from the scan
// nodes are floor positions with y = 0, so the viewer moves them down onto the floor

// ----------------------------------------------------------------------------

// CONTROLS -------------------------------------------------------------------

type RouteState = { key: string; pathKey: string; route: RouteResponse | null; error: string | null };
// the last route answer, plus which start|destination|traveler it was for

type RoutePlannerProps = {
    // what the parent page can pass in

    phoneDots?: PhoneDot[];
    // live phones for the 3d view, optional so /viewer will still work with no props too

    robotRouteSteps?: RouteStep[];
    // the simulated robot's route from /live

    capturingDeviceId?: string | null;

    trailPoints?: Xz[];
    // M5 the robot phone's saved samples during the run
    // R12.3 phone capturing during a run from /live

    robotOnly?: boolean;
    // M5 robot only view from /live, hides the person option

};

export default function RoutePlanner({ phoneDots, robotRouteSteps, capturingDeviceId, robotOnly, trailPoints }: RoutePlannerProps) {
    // viewer screen is here

    // Memory -------------------------

    const { graph, graphError, lastChange } = useGraph(MAP_VERSION_ID);
    // the graph from the database, null while loading

    const [modelStatus, setModelStatus] = useState<ModelStatus>('loading');
    // is the scan loading, ready, or broken

    const [startChoice, setStartChoice] = useState('');
    const [destinationChoice, setDestinationChoice] = useState('');
    // what the user picked, empty = use the first option

    const [pickedProfile, setProfile] = useState<Profile>('human');
    // which one the user picks

    let profile: Profile = pickedProfile;
    // the traveler we will use

    if (robotOnly === true) {

        profile = 'robot';
        // robot only forces robot

    }

    const [showSplat, setShowSplat] = useState(false);
    // false = mesh
    // true = splat

    const [routeState, setRouteState] = useState<RouteState | null>(null);
    // empty until a route is found

    const [loadingKey, setLoadingKey] = useState<string | null>(null);
    // which request is waiting for the server

    // --------------------------------

    const nodes = useMemo(() => graph?.nodes ?? [], [graph]);
    const segments = useMemo(() => graph?.segments ?? [], [graph]);
    const destinations = useMemo(() => (graph?.destinations ?? []).filter((item) => item.is_active), [graph]);

    const places = useMemo(() => placesFor(nodes, destinations), [nodes, destinations]);
    // one entry per node, named after its destination (Door, Front of Room, ...)

    const destinationPlaces = places.filter((place) => place.destination_id !== null);
    // only places that are destinations can be picked as Destination

    const nameOf = placeNamer(places);

    const startNodeId = startChoice || places[0]?.node_id || '';
    const destinationId = destinationChoice || destinationPlaces[0]?.destination_id || '';
    const destination = destinations.find((item) => item.destination_id === destinationId);

    const routeKey = `${startNodeId}|${destinationId}|${profile}`;
    // changes whenever start, destination, or traveler changes

    const current = routeState?.key === routeKey ? routeState : null;
    // old routes are hidden as soon as anything changes (no stale human route on robot)

    const route = current?.route ?? null;

    const pathKey = graph ? pathStateKey(graph) : '';
    // empty while the graph is still loading

    // --------------------------------

    // Finding route button -----------

    function doFindRoute() {
        // runs when the user clicks Find Route

        if (!startNodeId || !destinationId) return;

        const key = routeKey;
        const request: RouteRequest = { map_version_id: MAP_VERSION_ID, start_node_id: startNodeId, destination_id: destinationId, profile };

        setLoadingKey(key);
        // button shows "Finding route..."

        fetchRoute(request, key, pathKey)
            .finally(() => setLoadingKey((waiting) => (waiting === key ? null : waiting)));
        // the server runs the routing on the database graph
    
    }

    function fetchRoute(request: RouteRequest, key: string, routePathKey: string, signal?: AbortSignal) {
        // asks /api/route and saves answer with path state it was for
    

        return fetch('/api/route', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(request),
            signal,
        })
        // signal lets us cancel the request if path changes

            .then(async (res) => {
                const body = await res.json();
                if (!res.ok) throw new Error(body?.error?.message ?? `Route request failed (${res.status})`);
                setRouteState({ key, pathKey: routePathKey, route: body as RouteResponse, error: null });
                // saving the route with its path state

            })
            .catch((e: Error) => {

                if (e.name !== 'AbortError') setRouteState({ key, pathKey: routePathKey, route: null, error: e.message });
                // cancelled request is not an error, ignore

            });
    
    }

    useEffect(() => {
        // a route is on screen, but it was created before the last path change

        if (current === null || current.pathKey === pathKey || !startNodeId || !destinationId) {

            return;
            // no route on screen so its up to date

        }

        const controller = new AbortController();
        // cancel if changes come again

        const request: RouteRequest = { map_version_id: MAP_VERSION_ID, start_node_id: startNodeId, destination_id: destinationId, profile };
        // same request the button sends

        fetchRoute(request, routeKey, pathKey, controller.signal);
        // ask once again, and save the answer with a new pathKey

        return () => controller.abort();
        // clean up

    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathKey, current?.key]);
    // run again only when paths change

    const rerouteNotice = lastChange && lastChange.messages.length > 0 ? lastChange.messages.join(', ') : null;
    //R9

    // VISUALS ----------------------------------------------------------------

    const routeColor = profile === 'human' ? 'deepskyblue' : 'orange';
    // blue for human. orange for the robot

    const [openMenu, setOpenMenu] = useState(false);
    // hamburger menu for phone users

    function segmentLength(segmentId: string) {
        // length of one path segment, for the step list
        return segments.find((segment) => segment.segment_id === segmentId)?.distance_m ?? 0;
    }

    const subtitle = graph ? `${graph.site.name} · ${graph.map_version.version_label}` : 'Loading map…';

    const scanNote =
        modelStatus === 'loading' ? 'Loading 3D scan…'
        : modelStatus === 'error' ? 'The 3D scan could not be loaded. Showing the route graph only.'
        : null;

    const destinationName = destination?.name ?? 'the destination';

    const isLoading = loadingKey === routeKey;

    return (
        <div className="relative h-full w-full overflow-hidden bg-black">
            {/* entire screen, relative lets the controls lay on top of it*/}

            <div className="absolute inset-0">
                {/*3d view fills entire screen*/}

                <SceneViewer

                modelUrl={MODEL_URL}

                splatUrl={showSplat ? SPLAT_URL : null}

                floorY={FLOOR_Y}

                onModelStatus={setModelStatus}

                nodes={nodes}

                segments={segments}

                destinations={destinations}

                routeSteps={route?.steps ?? []}

                routeColor={routeColor}

                phoneDots={phoneDots}

                robotRouteSteps={robotRouteSteps}

                capturingDeviceId={capturingDeviceId}

                trailPoints={trailPoints}

                />
            </div>

            <button
                type="button"

                aria-label="Open the route menu"

                aria-expanded={openMenu}

                onClick={() => setOpenMenu(true)}

                className={`absolute left-4 top-4 z-20 rounded-lg bg-[#0f1a2e]/90 p-3 shadow-lg backdrop-blur md:hidden ${openMenu ? 'hidden' : ''}`}
            >

                {/*hamburger button for phone users*/}
                <span className="block h-0.5 w-6 bg-white" />
                <span className="mt-1.5 block h-0.5 w-6 bg-white" />
                <span className="mt-1.5 block h-0.5 w-6 bg-white" />
                {/*the three white bars for hamburger menu*/}
            </button>

            <aside className={`absolute inset-y-0 left-0 z-10 w-full max-w-xs flex-col gap-4 overflow-y-auto bg-[#0f1a2e]/90 p-5 text-sm text-white shadow-2xl backdrop-blur-md md:flex ${openMenu ? 'flex' : 'hidden'}`}>
            {/*purple panel, opaciity set a little lower, blurs content behind it. Hidden on phones unless openMenu*/}

                <div className="flex items-start justify-between">
                    {/*close button on the right, title on the left*/}
                    <div>
                        <h1 className="text-lg font-semibold">Route Planner</h1>
                        <p className="text-xs text-purple-200">{subtitle}</p>
                        <p className="mt-1 text-xs text-purple-200">3D view: drag to rotate, right-drag to pan, scroll to zoom.</p>
                        {scanNote && <p className="mt-1 text-xs text-yellow-200">{scanNote}</p>}
                        {rerouteNotice && <p role="status" className="mt-1 text-xs font-medium text-orange-300">Last path change: {rerouteNotice}.{route ? ' Route recalculated.' : ''}</p>}
                    </div>
                    <button type="button" aria-label="Close route menu" onClick={() => setOpenMenu(false)} className="rounded p-1 text-2xl leading-none text-purple-100 hover:bg-white/10 md:hidden">
                        ×
                    </button>
                </div>

                {graphError ? (
                    <p role="alert" className="font-medium text-red-300">Could not load the map: {graphError}</p>
                ) : (
                    <>
                        <label className="flex flex-col gap-1 font-medium">
                            Start
                            <select className="rounded-md border border-white/20 bg-white/10 p-2 font-normal text-white" value={startNodeId} disabled={!graph} onChange={(event) => setStartChoice(event.target.value)}>
                                {/*dropdown*/}
                                {places.map((place) => <option key={place.node_id} value={place.node_id} className="text-gray-900">{place.name}</option>)}
                                {/*each place has one option*/}
                            </select>
                        </label>

                        <label className="flex flex-col gap-1 font-medium">
                            Destination
                            <select className="rounded-md border border-white/20 bg-white/10 p-2 font-normal text-white" value={destinationId} disabled={!graph} onChange={(event) => setDestinationChoice(event.target.value)}>
                                {/*dropdown for destination*/}
                                {destinationPlaces.map((place) => <option key={place.destination_id} value={place.destination_id!} className="text-gray-900">{place.name}</option>)}
                                {/*each destiantion has one option*/}
                            </select>
                        </label>

                        <fieldset className="flex flex-col gap-1">
                            {/*groups both buttons together*/}
                            <legend className="mb-1 font-medium">Traveler</legend>
                            {robotOnly !== true && (
                            <label className="flex items-center gap-2">
                                <input type="radio" name="traveler" className="accent-yellow-400" checked={profile === 'human'} onChange={() => setProfile('human')} />
                                {/*yellow when selected*/}
                                Person
                            </label>
                            )}
                            {/* m5 no Person option in robot only */}
                            <label className="flex items-center gap-2">
                                <input type="radio" name="traveler" className="accent-yellow-400" checked={profile === 'robot'} onChange={() => setProfile('robot')} />
                                Robot
                                <span className="rounded bg-orange-200 px-1.5 text-xs font-medium text-orange-900">Simulated</span>
                                {/*simulated tag*/}
                            </label>
                        </fieldset>

                        <label className="flex items-center gap-2">
                            <input type="checkbox" className="accent-yellow-400" checked={showSplat} onChange={(event) => setShowSplat(event.target.checked)} />
                            Splat 
                        </label>

                        <button type="button" className="rounded-md bg-yellow-400 py-2 font-semibold text-gray-900 hover:bg-yellow-300 disabled:opacity-50" onClick={doFindRoute} disabled={!graph || isLoading}>
                            {/*yellow button with dark text for readability*/}
                            {/*SFSU colors btw*/}
                            {isLoading ? 'Finding route…' : 'Find route'}
                        </button>

                        <div aria-live="polite">
                            {/*result*/}
                            {current === null ? (
                                <p className="text-purple-200">Select a start and a destination, then choose Find route.</p>
                            ) : current.error !== null ? (
                                <p role="alert" className="font-medium text-red-300">Could not calculate a route: {current.error}</p>
                            ) : route?.status === 'unreachable' ? (
                                <p className="font-medium text-red-300">No permitted {profile === 'robot' ? 'robot ' : ''}route from {nameOf(startNodeId)} to {destinationName}.</p>
                            ) : route && route.steps.length === 0 ? (
                                <p className="font-medium text-yellow-300">Start and destination are the same ({destinationName}). No route needed.</p>
                                // start node = destination node, nothing to walk
                            ) : route ? (
                                <div>
                                    <p className="text-3xl font-semibold text-yellow-300">{formatMeters(route.total_distance_m)}</p>
                                    {/*Distance is now yellow as well*/}
                                    <p className="mt-1 font-medium">{nameOf(route.start_node_id)} → {destinationName}</p>
                                    <ol className="mt-2 list-decimal pl-5 text-purple-100">
                                        {route.steps.map((step) => <li key={step.segment_id}>{nameOf(step.from_node_id)} → {nameOf(step.to_node_id)} ({formatMeters(segmentLength(step.segment_id))})</li>)}
                                        {/*Step by step: "Door → Front of Room (5.1 m)"*/}
                                    </ol>
                                    <p className="mt-2 text-xs text-purple-300">Calculated by /api/route · graph revision {route.graph_revision}</p>
                                </div>
                            ) : null}
                        </div>
                    </>
                )}

                <div className="mt-auto space-y-1 border-t border-white/20 pt-3 text-xs text-purple-100">
                {/*The legend at the bottom of the panel*/}

                <p><span className="mr-2 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: 'lime' }} />Open path segment</p>
                <p><span className="mr-2 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: 'red' }} />Closed path segment</p>
                <p><span className="mr-2 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: '#f472b6' }} />Humans only (no robots)</p>
                <p><span className="mr-2 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: 'deepskyblue' }} />Person route</p>
                <p><span className="mr-2 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: 'orange' }} />Simulated robot route</p>
                {/*Matching legend colors with actual colors in 3d*/}

                { phoneDots !== undefined && (
                    <>
                        <p><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: 'deepskyblue' }} />Visitor phone</p>
                        <p><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: 'orange' }} />Simulated robot (ring = capturing)</p>
                    
                    </>
                )}

                </div>

            </aside>

        </div>
    );

}
