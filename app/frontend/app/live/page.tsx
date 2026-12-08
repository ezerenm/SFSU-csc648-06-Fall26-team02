"use client";

// IMPORTS --------------------------------------------------------------------

import { useEffect, useMemo, useState } from "react";
// react memory and sice tasks

import type { RouteRequest, RouteResponse } from "@/lib/spatial/contracts";
// the api data shapes

import { ACTIVE_MAP } from "@/lib/spatial/activeMap";
// which scanned room to show (SEIC 210 for Demo Day)

import { ARRIVED_M, distance, pickStartNode, routePolyline, type Xz } from "@/lib/spatial/liveRoute";
// arrival distance, the meters between points, and turning a route into a line

import { formatMeters, placeNamer, placesFor } from "@/lib/spatial/places";
// place names and formatting

import { canStartFromLivePosition, getChipLook, getTrackingColor } from "@/lib/spatial/trackingStatus";
// R4.1 status chip color and R6.4 live start rule

import { checkLiveStart, findNearestSegment, type SegmentAttachment } from "@/lib/spatial/segmentAttach";
// R6.2.2 snap to the nearest path and R6.3 checking if its too far

import { listPhones, pickNavigationPhone } from "@/lib/spatial/livePhones";
// every phone and which one /live navigate with

import { getDeviceName, getDeviceType } from "@/lib/spatial/deviceTypes";
// R19 either visitor or robot proxy

import { useLivePhones } from "@/components/live/useLivePhones";
// Realtime and smoothing out lag

import LiveMap from "@/components/live/LiveMap";
// the 2d map

import TrackingChip from "@/components/live/TrackingChip";
// the status chip

import { useGraph } from "@/components/live/useGraph";
// R9 graph that refreshes every 3 s so closures reroute

import { pathStateKey } from "@/lib/spatial/pathState";
// R9 fingerprint of open/closed and robot access

import { pickRobotPhone, planRobotStart, robotPosition } from "@/lib/spatial/robotRoute";
// R9.2 which phone is the simulated robot and where its route starts

import { useRouteRequest } from "@/components/live/useRouteRequest";
// R9.2 the robot route from /api/route with profile = robot

import { addSampleIfNew, EMPTY_COUNTS, getCaptureStatus, type CaptureCounts } from "@/lib/spatial/captureStatus";
// R12.3 live capture status and counts

import RoutePlanner from "@/components/viewer/RoutePlanner";
// the existing 3d viewer with its route, used for the 3d tab

import { isPhoneShownInView } from "@/lib/spatial/robotOnlyView";
// m5 robot only view

import type { RobotTarget } from "@/lib/spatial/robotGoTo";

import { useRobotTrail } from "@/components/live/useRobotTrail";
// M5 the robot's saved samples and its newest attempt

import { delaySeconds, delayTone, describeArrival, medianDelaySeconds, offRoute, TRAIL_COLOR, trailStart, walkedMeters, type Tone } from "@/lib/spatial/robotTrail";
// M5 pilot readout: trail, off route, delay and arrival error
// R5.6 the robots current go to target

import { phoneDotsFor } from "@/lib/spatial/phoneDots";
// turns the live phones into 3d dots

import { supabaseBrowser } from "@/lib/spatial/supabaseBrowser";
// R11.1 who is signed in on this browser

import { runProblemMessage } from "@/lib/spatial/runMessages";
// R11.1 messages for when Starting or Stopping a run fails

import AboutFooter from "@/components/ui/about-footer";

// IMPORTS end ----------------------------------------------------------------

// SETTINGS -------------------------------------------------------------------

const MAP_VERSION_ID = ACTIVE_MAP.mapVersionId;

const TONE_CLASS: Record<Tone, string> = { good: "text-lime-300", warn: "text-yellow-300", bad: "text-red-300", none: "text-purple-200" };
// M5 readout colors: fine, watch, problem, no data
// the room set in lib/spatial/activeMap.ts

const AUTO = "auto";
// My Current Location option on the start list

const selectClasses = "rounded-md border border-white/20 bg-white/10 px-3 py-2 text-sm text-white";
// the style for the two dropdowns
// same white as /viewer

type RouteState = { key: string; route: RouteResponse | null; error: string | null };
// the last routw and which destination it was for

type ViewMode = "2d" | "3d";
// which tab is on

// SETTINGS end ---------------------------------------------------------------

export default function LivePage() {
  // the /live page

  // Memory ---------------------------

  const { graph, graphError, lastChange } = useGraph(MAP_VERSION_ID);
  // R9 the map from /api/graph, refreshed every 3 s
  // null while loading


  const [viewMode, setViewMode] = useState<ViewMode>("3d");
  // 3d main view

  const [robotOnlyIsOn, setRobotOnlyIsOn] = useState(false);
  // m5 demo, it hides the person route and visitor phone

  const [destinationId, setDestinationId] = useState("");
  // the destination the user picked

  const [startChoice, setStartChoice] = useState(AUTO);
  // "auto" is the live position
  // its a node_id otherwise

  const [autoStartId, setAutoStartId] = useState<string | null>(null);
  // the node we start from when we use live position

  const [routeState, setRouteState] = useState<RouteState | null>(null);
  // the last route we received

  const [robotDestinationId, setRobotDestinationId] = useState("");
  // R9.2 where the simulated robot should go
  // empty means no robot route

  const [robotStartId, setRobotStartId] = useState<string | null>(null);
  // R9.2 the node the robot route starts from

  const [liveRobotTarget, setLiveRobotTarget] = useState<RobotTarget | null>(null);
  // R5.6 where the operator sent the robot, null when it has no target

  const [runIsActive, setRunIsActive] = useState(false);
  // R12.3 true between Start and Stop

  const [captureCounts, setCaptureCounts] = useState<CaptureCounts>(EMPTY_COUNTS);
  // R12.3 the number of samples, attempts, and failures

  const [lastCountedSampleId, setLastCountedSampleId] = useState<string | null>(null);
  // R12.3 the last counts we sent to the server, so we dont send the same ones again

  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  // R11.1 the run id from /api/runs
  // its null when no run is saved

  const [runProblemText, setRunProblemText] = useState<string | null>(null);
  // R11.1 why Start and Stop failed

  const [databaseCounts, setDatabaseCounts] = useState<CaptureCounts | null>(null);

  const [runStartedAt, setRunStartedAt] = useState<string | null>(null);
  // M5 when Start run was pressed; the trail starts here and stays on screen after Stop run

  const [plannedRobotRoute, setPlannedRobotRoute] = useState<{ key: string; points: Xz[] } | null>(null);
  // M5 the robot route as planned when the target was set
  // off route is measured against this one, because the live route is re-planned from the robot's spot as it walks
  // R11.1 the counts the database has for this current run
  // it is null until the first answer

  const { phones, nowMs, liveError } = useLivePhones(MAP_VERSION_ID);
  // each phones newest message
  // the clock

  const phoneDots = useMemo(() => phoneDotsFor(phones, nowMs), [phones, nowMs]);
  // the same phones as the 2d map, but as 3d dots
  // useMemo will only rebuld the list when the phones change 

  // Memory end -----------------------

  // Loading the graph: moved to useGraph (R9)



  // The phone we navigate with -------

  const nodes = useMemo(() => graph?.nodes ?? [], [graph]);
  const segments = useMemo(() => graph?.segments ?? [], [graph]);
  const destinations = useMemo(() => (graph?.destinations ?? []).filter((destination) => destination.is_active), [graph]);
  // pieces of the graph

  const places = useMemo(() => placesFor(nodes, destinations), [nodes, destinations]);
  // one place per node
  // same names in /viewer

  const destinationPlaces = places.filter((place) => place.destination_id !== null);
  // only the places you can navigate to

  const nodeName = placeNamer(places);
  // node_id to place name

  const navigationPhone = pickNavigationPhone(phones);
  // the visitor phone
  // or the newest phone if we dont know the visitor 

  const trackingColor = getTrackingColor(navigationPhone === null ? null : navigationPhone.latestMessage, nowMs);
  // R4.1 green, yellow, red, or gray

  const chipLook = getChipLook(navigationPhone === null ? null : navigationPhone.latestMessage, navigationPhone === null ? null : navigationPhone.localizingSince, nowMs);
  // chips color and words

  let livePosition: Xz | null = null;
  // where the phone is on the floor

  if (navigationPhone !== null && navigationPhone.latestPosition !== null && navigationPhone.latestPosition.world_position !== null) {
    // we have a position for this phone

    livePosition = { x_m: navigationPhone.latestPosition.world_position.x_m, z_m: navigationPhone.latestPosition.world_position.z_m };
    // keeping only x and z

  }

  let ageInSeconds: number | null = null;
  // how old the newest message is

  if (navigationPhone !== null) {

    ageInSeconds = (nowMs - new Date(navigationPhone.latestMessage.received_at).getTime()) / 1000;
    // subtract when it was sent in seconds

  }

  // The phone we navigate with end ---

  // Live start -----------------------
  // R6.4, R6.2.2, and R6.3

  let attachment: SegmentAttachment | null = null;
  // where the phone snaps onto the nearest path
  // R6.2.2

  let liveStartProblem: string | null = null;
  
  if (startChoice === AUTO && canStartFromLivePosition(trackingColor) && livePosition !== null && segments.length > 0) {
    // R6.4: we only pick and repick the live start when the status chip is green

    attachment = findNearestSegment(segments, livePosition);
    // R6.2.2 snap onto the nearest open path

    liveStartProblem = checkLiveStart(attachment);
    // R6.3 too far from any path

    let wantedStartId: string | null = null;
    // the start node we want

    if (liveStartProblem === null && attachment !== null) {

      const segment = attachment.segment;
      // the path snapped onto

      const segmentEnds = nodes.filter((node) => node.node_id === segment.start_node_id || node.node_id === segment.end_node_id);
      // the two nodes at the end of this path

      const startNode = pickStartNode(segmentEnds, attachment.attachPoint, autoStartId);

      wantedStartId = startNode === null ? null : startNode.node_id;

    }

    if (wantedStartId !== autoStartId) {
      // the start changed

      setAutoStartId(wantedStartId);
      // saving it 

    }

  }
  // when the chip isn't green we keep the old start
  // the route wouldnt disappear if tracking is yellow

  if (startChoice === AUTO && autoStartId === null && liveStartProblem === null) {
    // using the live position but we don't have a start yet

    if (!canStartFromLivePosition(trackingColor)) {
      // R6.4 status chip isnt green

      liveStartProblem = "A live start needs an accurate position (green). The phone currently says: " + chipLook.label;

    } else if (livePosition === null) {

      liveStartProblem = "Waiting for the phone's position.";

    }
  }

  // Live start end -------------------

  // Getting the route ----------------

  let startId: string | null = null;
  // the node the route starts from

  if (startChoice === AUTO) {

    startId = autoStartId;
    // live position
     
  } else {

    startId = startChoice;
    // the node picked by the user

  }

  const routeKey = startId && destinationId ? startId + "|" + destinationId : null;
  // a key for the start to this destination

  const pathKey = graph ? pathStateKey(graph) : "";
  // R9 changes when a segment closes, reopens or gets robot restricted

  const requestKey = routeKey ? routeKey + "#" + pathKey : null;
  // R9 ask again when the start, destination or path state changes

  useEffect(() => {
    // asks /api/route everytime the start or the destination changes

    if (!requestKey) {

      return;

    }
    // nothing to ask for

    const key = requestKey.split("#")[0];
    // the start|destination part, so the old route stays on screen until the new one arrives

    const [startNodeId, routeDestinationId] = key.split("|");
    // split the key back into its two ids

    const controller = new AbortController();
    // lets us cancel if the start changes again

    const request: RouteRequest = {map_version_id: MAP_VERSION_ID, start_node_id: startNodeId, destination_id: routeDestinationId, profile: "human" };
    // what we send to the server

    fetch("/api/route", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request), signal: controller.signal,
    
    })

      .then(async (response) => {

        const body = await response.json();
        if (!response.ok) {
          throw new Error(body?.error?.message ?? "Route request failed (" + response.status + ")");
    
        }
        setRouteState({ key, route: body as RouteResponse, error: null });
        // saving the route

      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") {
          setRouteState({ key, route: null, error: error.message });
        
        }
        // saving the error
      });

      return () => controller.abort();

  }, [requestKey]);

  const routeResult = routeState && routeState.key === routeKey ? routeState : null;
  // only use the answer if it is for the start or destination we have right now

  const route = routeResult?.route ?? null;
  // the route itself

  const routePoints = useMemo(() => (route ? routePolyline(segments, route.steps) : []), [route, segments]);
  // the route as a list of points

  const destination = destinations.find((item) => item.destination_id === destinationId) ?? null;
  // the destination object

  const destinationNode = destination ? nodes.find((node) => node.node_id === destination.node_id) ?? null : null;
  // the node the destination is on

  const arrived = trackingColor === "green" && livePosition !== null && destinationNode !== null && 
    distance(destinationNode.position, livePosition) <= ARRIVED_M;
    // arrive = accurate position within one meter of the destination

  const rerouteNotice = lastChange && lastChange.messages.length > 0 && nowMs - lastChange.at < 20000 ? lastChange.messages.join(", ") : null;
  // R9 banner for 20 s after a path changes, long enough to point at in a demo

  const segmentLength = (segmentId: string) => segments.find((segment) => segment.segment_id === segmentId)?.distance_m ?? 0;
  // length of just one step

  // Getting the route end ------------

  // Robot route ----------------------
  // R9.2 the simulated robot gets its own route on robot-allowed paths only
  // it is recalculated when a path closes, reopens or gets restricted for robots

  const robotPhone = pickRobotPhone(phones);
  // the robot proxy phone, or null

  const robotTrackingColor = getTrackingColor(robotPhone === null ? null : robotPhone.latestMessage, nowMs);
  // the robot's own status chip color

  const robotStart = planRobotStart(robotPhone, robotTrackingColor, nodes, segments, robotStartId);
  // same start rules as the visitor (green chip, within 2 m), robot paths only

  if (robotStart.startNodeId !== robotStartId) {

    setRobotStartId(robotStart.startNodeId);
    // saving it so the start does not flicker between two nodes

  }

  const robotRoute = useRouteRequest(MAP_VERSION_ID, robotStart.startNodeId, robotDestinationId || null, "robot", pathKey);
  // profile = robot skips closed paths and paths restricted for robots

  const robotRoutePoints = useMemo(() => (robotRoute.route ? routePolyline(segments, robotRoute.route.steps) : []), [robotRoute.route, segments]);
  // the robot route as a list of points

  const robotDestination = destinations.find((item) => item.destination_id === robotDestinationId) ?? null;

  const robotDestinationNode = robotDestination ? nodes.find((node) => node.node_id === robotDestination.node_id) ?? null : null;

  const robotSpot = robotPosition(robotPhone);
  // the robot's last real spot

  const robotArrived = robotTrackingColor === "green" && robotSpot !== null && robotDestinationNode !== null &&
    distance(robotDestinationNode.position, robotSpot) <= ARRIVED_M;
  // same arrival rule as the visitor

  const robotIdForLiveTarget = robotPhone === null ? null : robotPhone.deviceId;
  // R5.6 the robot phone we ask about

  useEffect(() => {
    // R5.6 asks for the robots go to target every 3 seconds

    if (robotIdForLiveTarget === null) {

      return;

    }
    // no robot phone sonothing to ask

    const robotIdToAsk = robotIdForLiveTarget;

    async function readLiveRobotTarget() {

      const liveTargetResponse = await fetch("/api/robot-commands?device_id=" + encodeURIComponent(robotIdToAsk) + "&map_version_id=" + MAP_VERSION_ID);
      // the public route for the live map

      if (!liveTargetResponse.ok) {

        return;

      }
      // try again

      const liveTargetAnswer = await liveTargetResponse.json();

      setLiveRobotTarget(liveTargetAnswer.command ?? null);
      // null after the robot arrives

      if (liveTargetAnswer.command) {

        setRobotDestinationId(liveTargetAnswer.command.destination_id);
        // the robot route follows the operators target

      }
    }

    void readLiveRobotTarget();
    // ask once

    const liveTargetTimer = setInterval(readLiveRobotTarget, 3000);
    // then ask every 3 seconds

    return () => clearInterval(liveTargetTimer);
    // stop asking when the page is closed

  }, [robotIdForLiveTarget]);

  // Robot route end ------------------

  // Robot trail readout --------------
  // M5 pilot readout: trail of saved samples, off route, delay, arrival error

  const planKey = liveRobotTarget !== null ? "target:" + liveRobotTarget.test_point_id + "@" + liveRobotTarget.issued_at : robotDestinationId !== "" ? "destination:" + robotDestinationId : null;
  // one plan per operator target, or per robot destination picked by hand

  const routeIsForThisTarget = robotRoute.route !== null && robotRoute.route.status === "valid" && robotRoute.route.destination_id === robotDestinationId;
  // skip the old route that stays on screen until the new one arrives

  if (planKey !== null && routeIsForThisTarget && robotRoutePoints.length >= 2 && (plannedRobotRoute === null || plannedRobotRoute.key !== planKey)) {

    setPlannedRobotRoute({ key: planKey, points: robotRoutePoints });
    // keep the first route for this target

  }

  const trailSince = trailStart(runStartedAt, liveRobotTarget === null ? null : liveRobotTarget.issued_at);
  // from Start run, or from when the operator sent the target

  const robotTrail = useRobotTrail(MAP_VERSION_ID, robotPhone === null ? null : robotPhone.deviceId, trailSince, runIsActive || liveRobotTarget !== null);
  // reads the database every 2 s while a run or a target is active

  const robotOffRoute = offRoute(robotSpot, plannedRobotRoute === null ? [] : plannedRobotRoute.points);
  // how far the robot's newest spot is from the planned route

  const newestRobotPose = robotPhone === null ? null : robotPhone.latestPosition;
  const latestDelay = newestRobotPose === null ? null : delaySeconds(newestRobotPose);
  const medianDelay = medianDelaySeconds(robotTrail.trail);
  // phone to server time for the newest sample, and the median over the trail

  const arrivalLine = describeArrival(robotTrail.arrival);
  // the server's error against the tape mark for the newest finished try

  const showRobotReadout = robotPhone !== null && (runIsActive || runStartedAt !== null || liveRobotTarget !== null);

  // Robot trail readout end ----------

  // Live capture ---------------------

  const captureStatus = getCaptureStatus(runIsActive, robotPhone, robotTrackingColor);
  // what the capture badge says

  const newestRobotSampleId = robotPhone === null ? null : robotPhone.latestMessage.sample_id;
  // the robots most recent message

  if (runIsActive && newestRobotSampleId !== lastCountedSampleId) {

    setCaptureCounts(addSampleIfNew(captureCounts, newestRobotSampleId, lastCountedSampleId));
    // count the new message

    setLastCountedSampleId(newestRobotSampleId);
    // remember it so it cannot be counted twice

  }

  async function toggleRun() {
    // R11.1 Start and Stop run now save a real run through /api/runs

    setRunProblemText(null);
    // clear the old message

    const sessionAnswer = await supabaseBrowser.auth.getSession();
    // asks supabase who is signed in on this browser

    const signedInSession = sessionAnswer.data.session;
    // null when nobody is signed in

    if (signedInSession === null) {

      setRunProblemText(runProblemMessage(runIsActive ? "stop" : "start", 401, undefined));

      return;
      // the runs api needs a signed in dev, operator, or administrator

    }

    const runHeaders = { "Content-Type": "application/json", Authorization: "Bearer " + signedInSession.access_token };
    // the same two headers for start and stop

    if (runIsActive) {
      // stop

      if (activeRunId !== null) {

        const stopResponse = await fetch("/api/runs", { method: "PATCH", headers: runHeaders, body: JSON.stringify({ run_id: activeRunId, action: "stop" }) });
        // tells the server the run has ended

        if (!stopResponse.ok) {

          const stopAnswer = await stopResponse.json().catch(() => ({}));
          // the server's reason
          // or empty object if nothing was sent

          setRunProblemText(runProblemMessage("stop", stopResponse.status, stopAnswer.reason));
          // keep the run going on screen so the user can retry

          return;

        }
      }

      setRunIsActive(false);
      // stop = the counts stay on the screen as a record of what was captured

    } else {
      // Start

      if (robotPhone === null) {

        setRunProblemText("No simulated robot phone is sending yet.");

        return;
        // a run belongs to one phone, so we need the robot phone first

      }

      const startResponse = await fetch("/api/runs", { method: "POST", headers: runHeaders, body: JSON.stringify({ map_version_id: MAP_VERSION_ID, device_id: robotPhone.deviceId }) });
      // asks the server to start a run for the robot phone

      const startAnswer = await startResponse.json().catch(() => ({}));
      // either { run_id } or { reason }

      if (!startResponse.ok) {

        setRunProblemText(runProblemMessage("start", startResponse.status, startAnswer.reason));
        
        return;
        // 401 not signed in
        // 403 wrong role
        // 409 already running

      }

      setActiveRunId(startAnswer.run_id);
      setRunStartedAt(new Date().toISOString());
      // M5 a new run starts a new trail
      setDatabaseCounts(null);
      setCaptureCounts(EMPTY_COUNTS);
      setLastCountedSampleId(newestRobotSampleId);
      setRunIsActive(true);
      // restart fresh
      // skip previous message
    }
  }
  
  useEffect(() => {
    // R11.1 asks the database for this run's counts every 3 secs while the run is active

    if (!runIsActive || activeRunId === null) {

      return;
      // no run, so there is nothing to ask

    }

    const countsTimer = setInterval(async () => {

      const countsResponse = await fetch("/api/runs/counts?run_id=" + activeRunId);
      // samples, attempts, and failures saved for this run

      if (countsResponse.ok) {

        setDatabaseCounts(await countsResponse.json());
        // save them for the screen

      }
    }, 3000);

    return () => clearInterval(countsTimer);
    // stop asking when the run stops or the page closes

  }, [runIsActive, activeRunId]);

  let shownCounts = captureCounts;
  // our own counting until the database answers

  if (databaseCounts !== null) {

    shownCounts = databaseCounts;
    // the database counts when we have them

  }



  // Live capture end -----------------

  // Status chip text -----------------

  let chipText = "";
  // words after the status chip label

  if (liveError) {

    chipText = "Could not read live data: " + liveError;

  } else if (ageInSeconds !== null) {

    if (ageInSeconds < 60) {
      // if age is under a minute, show seconds

      chipText = "updated " + ageInSeconds.toFixed(1) + " seconds ago";

    } else if (ageInSeconds < 3600 ) {
      // if age is under an hour, show minutes

      chipText = "last seen " + Math.round(ageInSeconds / 60) + " minutes ago";

    } else if (ageInSeconds < 86400) {
      // if age is under a day, show hours

      chipText = "last seen " + Math.round(ageInSeconds / 3600) + " hours ago";

    } else {
      // if age is a day or more, show days

      chipText = "last seen " + Math.round(ageInSeconds / 86400 ) + " days ago";
    }

    if (navigationPhone !== null && navigationPhone.latestMessage.data_origin === "synthetic") {

      chipText = chipText + " · test data";
      // making sure test data isnt mixed up with real localization

    }
  }

  // Status chip text end -------------

  // Robot only view ------------------

  function toggleRobotOnly() {
    // m5 the robot only button

    if (robotOnlyIsOn) {

      setRobotOnlyIsOn(false);
      // back to normal view

    } else {

      setRobotOnlyIsOn(true);
      // the robot only is on

      setDestinationId("");
      // clears the person destination so the person route goes away

    }
  }

  let robotPhoneIdForView: string | null = null;
  // which phone is the robot
  // its null if there is none

  if (robotPhone !== null) {

    robotPhoneIdForView = robotPhone?.deviceId;

  }

  const shownPhoneDots = phoneDots.filter((onePhoneDot) => isPhoneShownInView(onePhoneDot.deviceId, robotOnlyIsOn, robotPhoneIdForView));
  // phones for the 3d map

  const shownPhoneList = listPhones(phones).filter((onePhoneState) => isPhoneShownInView(onePhoneState.deviceId, robotOnlyIsOn, robotPhoneIdForView));
  // phones for the 2d map 

  // Robot only view end --------------

  return (

    <div className="min-h-screen w-full bg-purple-950 text-white">
    {/* SFSU purple for the background */}

    <main className={"mx-auto w-full p-4 " + (viewMode === "3d" ? "max-w-6xl" : "max-w-3xl")}>
    {/* wide page so the 3d viewer has some room */}

        <h1 className="text-xl font-semibold">Live Navigation</h1>
        <p className="text-xs text-purple-200">
            {graph ? graph.site.name + " · " + graph.map_version.version_label : graphError ? "Couldn't load the map: " + graphError : "Loading map…"}

            </p>
            {/* the side and map version */}

            <div className="my-3 flex flex-wrap items-center justify-between gap-3">

                <TrackingChip trackingColor={chipLook.trackingColor} label={chipLook.label} extraText={chipText} />
                {/* R4.1 status chip */}

                <div className="inline-flex rounded-md border border-white/20 text-sm" role="group" aria-label="Map view">
                {/* 2d and 3d toggle */}

                    <button type="button" aria-pressed={viewMode === "2d"} onClick={() => setViewMode("2d")}
                        className={"rounded-l-md px-3 py-1.5 " + (viewMode === "2d" ? "bg-yellow-400 font-semibold text-gray-900" : "bg-white/10 text-white hover:bg-white/20")}>
                          2D live
                        </button>

                        <button type="button" aria-pressed={viewMode === "3d"} onClick={() => setViewMode("3d")}
                            className={"rounded-r-md px-3 py-1.5 " + (viewMode === "3d" ? "bg-yellow-400 font-semibold text-gray-900" : "bg-white/10 text-white hover:bg-white/20")}>
                              3D
                            </button>
                          </div>

                          <button type="button" aria-pressed={robotOnlyIsOn} onClick={toggleRobotOnly}
                              className={"rounded-md border border-white/20 px-3 py-1.5 text-sm " + (robotOnlyIsOn ? "bg-orange-400 font-semibold text-gray-900" : "bg-white/10 text-white hover:bg-white/20")}>
                                Robot only
                              </button>
                              {/* M5 robot only view, orange when its on */}
                      </div>

                      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">

                              <button type="button" onClick={toggleRun}
                                  className="rounded-md bg-[#1f5bff] px-3 py-1.5 font-semibold text-white hover:bg-[#1648cc]">
                                  {runIsActive ? "Stop run" : "Start run"}
                              </button>
                              {/* R12.3 starting or stopping data collection run */}

                              <span className={captureStatus.isCapturing ? "font-semibold text-green-300" : "text-purple-200"}>

                                  {captureStatus.label}

                              </span>
                              {/* Capturing the data and waiting for the robot phone */}

                              <span className="text-purple-200">

                                Samples {shownCounts.samples} · Attempts {shownCounts.attempts} · Failures {shownCounts.failures}

                              </span>
                              {/* Noah's run api */}

                              {liveRobotTarget && <span className="font-semibold text-orange-300">Robot going to {liveRobotTarget.test_point_label}</span>}

                              {runProblemText && <span role="alert" className="font-medium text-red-300">{runProblemText}</span>}
                              {/* R11.1, why Start or Stop failed */}

                          </div>

                      {showRobotReadout && (
                        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm" aria-live="polite">
                          {/* M5 pilot readout for the simulated robot */}

                          <span>
                            <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: TRAIL_COLOR }} />
                            Trail <span className="font-semibold">{robotTrail.trail.length}</span> samples · {formatMeters(walkedMeters(robotTrail.trail))} walked
                          </span>

                          <span className={robotOffRoute === null ? TONE_CLASS.none : robotOffRoute.isOff ? TONE_CLASS.bad : TONE_CLASS.good}>
                            {robotOffRoute === null ? "Off route: no planned route yet" : robotOffRoute.isOff ? "Off route by " + robotOffRoute.distance_m.toFixed(2) + " m" : "On route (" + robotOffRoute.distance_m.toFixed(2) + " m from it)"}
                          </span>

                          <span className={TONE_CLASS[delayTone(latestDelay)]}>
                            Delay {latestDelay === null ? "n/a" : latestDelay.toFixed(1) + " s"}{medianDelay === null ? "" : " (median " + medianDelay.toFixed(1) + " s)"}
                          </span>

                          <span className={TONE_CLASS[arrivalLine.tone]}>Arrival: {arrivalLine.text}</span>

                          {robotTrail.error && <span role="alert" className="text-red-300">Could not read the trail: {robotTrail.error}</span>}

                        </div>
                      )}

                      {viewMode === "3d" && (
                      // 3d tab

                          <div className="h-[75vh] w-full overflow-hidden rounded">
                              <RoutePlanner phoneDots={shownPhoneDots} robotOnly={robotOnlyIsOn} robotRouteSteps={robotRoute.route ? robotRoute.route.steps : undefined} capturingDeviceId={captureStatus.isCapturing && robotPhone !== null ? robotPhone.deviceId : null} trailPoints={robotTrail.trail} />
                          </div>
                        
                      )}

                      {viewMode === "2d" && (
                        // 2d tab

                            <>

                              <div className="mb-3 flex flex-wrap gap-3">
                                  
                                  {!robotOnlyIsOn && (
                                  <label className="flex flex-col gap-1 text-sm">
                                      <span className="font-medium">Start</span>
                                      <select className={selectClasses} value={startChoice} onChange={(event) => setStartChoice(event.target.value)}>
                                          <option value={AUTO} className="text-gray-900"> My current location (live)</option>
                                          {places.map((place) => <option key={place.node_id} value={place.node_id} className="text-gray-900">{place.name}</option>)}
                                          
                                      </select>
                                  </label>
                                  )}
                                  {/*  dropdown */}
                                  
                                  {!robotOnlyIsOn && (
                                  <label className="flex flex-col gap-1 text-sm">
                                      <span className="font-medium">Destination</span>
                                      <select className={selectClasses} value={destinationId} onChange={(event) => setDestinationId(event.target.value)}>
                                          <option value="" className="text-gray-900">Select a destination</option>
                                          {destinationPlaces.map((place) => <option key={place.node_id} value={place.destination_id ?? ""} className="text-gray-900">{place.name}</option>)}
                                      </select>
                                    </label>
                                  )}
                                    {/*  destination dropdown */}

                                  <label className="flex flex-col gap-1 text-sm">
                                      <span className="font-medium">Simulated robot destination</span>
                                      <select className={selectClasses} value={robotDestinationId} onChange={(event) => setRobotDestinationId(event.target.value)}>
                                          <option value="" className="text-gray-900">No robot route</option>
                                          {destinationPlaces.map((place) => <option key={place.node_id} value={place.destination_id ?? ""} className="text-gray-900">{place.name}</option>)}
                                      </select>
                                    </label>
                                    {/* R9.2 robot destination dropdown */}

                              </div>

                              {graph && (
                                <LiveMap
                                  graph={graph}
                                  phones={shownPhoneList}
                                  nowMs={nowMs}
                                  routePoints={routePoints}
                                  robotRoutePoints={robotRoutePoints}
                                  destinationNode={destinationNode}
                                  attachLine={attachment !== null && livePosition !== null && !robotOnlyIsOn ? { from: livePosition, to: attachment.attachPoint } : null}
                                  highlightedDeviceId={navigationPhone === null ? null : navigationPhone.deviceId} 
                                  
                                  capturingDeviceId={captureStatus.isCapturing && robotPhone !== null ? robotPhone.deviceId : null}

                                  trailPoints={robotTrail.trail}

                                />
                      
                              )}
                              {/* the shared 2d map */}

                              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-purple-100">
                                {/* legend */}

                                <span><span className="mr-1.5 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: "lime" }} />Open path</span>

                                <span><span className="mr-1.5 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: "red" }} />Closed path</span>

                                <span><span className="mr-1.5 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: "#f472b6" }} />Humans only (no robots)</span>

                                {!robotOnlyIsOn && <span><span className="mr-1.5 inline-block h-2 w-4 rounded align-middle" style={{ backgroundColor: "deepskyblue" }} />Person route</span>}

                                <span><span className="mr-1.5 inline-block h-0 w-4 border-t-2 border-dashed align-middle" style={{ borderColor: "orange" }} />Simulated robot route</span>

                                {!robotOnlyIsOn && <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: "deepskyblue" }} />Visitor phone</span>}

                                <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: "orange" }} />Simulated robot</span>

                                <span><span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: TRAIL_COLOR }} />Robot trail (saved samples)</span>

                                
                              </div>

                              <section className="mt-3 text-sm" aria-live="polite">
                                {/* route messages */}

                                  {!robotOnlyIsOn && startChoice === AUTO && liveStartProblem && <p className="font-medium text-yellow-300">{liveStartProblem}</p>}
                                  {/* R6.3 and R6.4 message */}

                                  {rerouteNotice && <p role="status" className="font-medium text-orange-300">Path changed: {rerouteNotice}.{destination || robotDestination ? " Route recalculated." : ""}</p>}
                                  {/* R9 reroute alert */}

                                  {!robotOnlyIsOn && !destination && <p className="text-purple-200">Select a destination to see the shortest route.</p>}
                                  {destination && startId && !routeResult && <p className="text-purple-200">Finding route...</p>}
                                  {routeResult?.error && <p role="alert" className="font-medium text-red-300">Could not calculate a route: {routeResult.error}</p>}

                                  {arrived && destination && <p className="font-semibold text-lime-300">You have arrived at {destination.name}.</p>}
                                  {route?.status === "unreachable" && destination && <p className="font-medium text-red-300">Unreachable: no permitted route from {nodeName(route.start_node_id)} to {destination.name}.</p>}

                                  {route?.status === "valid" && !arrived && destination && (
                                      route.steps.length === 0 ? <p className="font-medium text-yellow-300">The start and destination are the same ({destination.name}). No route needed.</p>

                                      : (

                                          <>
                                              <p className="text-3xl font-semibold text-yellow-300">{formatMeters(route.total_distance_m)}</p>
                                              {/* the distance in gold, like /viewer */}
                                              <p className="mt-1 font-medium">{nodeName(route.start_node_id)} → {destination.name}</p>
                                              <ol className="mt-1 list-decimal pl-5 text-purple-100">
                                                {route.steps.map((step) => (

                                                    <li key={step.segment_id}>
                                                        {nodeName(step.from_node_id)} → {nodeName(step.to_node_id)} ({formatMeters(segmentLength(step.segment_id))})

                                                    </li>
                                                ))}
                                              </ol>
                                          </>
                                      )
                                  )}
                              </section>

                              {robotDestination && (
                                <section className="mt-3 text-sm" aria-live="polite">
                                  {/* R9.2 robot route messages */}

                                    <h2 className="font-medium text-orange-300">Simulated robot route</h2>

                                    {robotStart.problem && <p className="font-medium text-yellow-300">{robotStart.problem}</p>}
                                    {robotRoute.loading && <p className="text-purple-200">Finding the simulated robot route…</p>}
                                    {robotRoute.error && <p role="alert" className="font-medium text-red-300">Could not calculate the robot route: {robotRoute.error}</p>}

                                    {robotArrived && <p className="font-semibold text-lime-300">The robot has arrived at {robotDestination.name}.</p>}
                                    {robotRoute.route?.status === "unreachable" && <p className="font-medium text-red-300">Unreachable for the robot: no robot-allowed route from {nodeName(robotRoute.route.start_node_id)} to {robotDestination.name}.</p>}

                                    {robotRoute.route?.status === "valid" && !robotArrived && (
                                        robotRoute.route.steps.length === 0
                                          ? <p className="text-purple-100">The robot is already at {robotDestination.name}.</p>
                                          : <p className="text-purple-100"><span className="text-xl font-semibold text-orange-300">{formatMeters(robotRoute.route.total_distance_m)}</span> from {nodeName(robotRoute.route.start_node_id)} to {robotDestination.name}, robot-allowed paths only</p>
                                    )}
                                </section>
                              )}

                              <section className="mt-4 text-sm">
                                {/* R19, every phone on this map with its status chip */}

                                  <h2 className="mb-1 font-medium">Phones on this map</h2>

                                  {listPhones(phones).length === 0 && <p className="text-purple-200">No phone has sent anything yet.</p>}

                                  <ul className="flex flex-col gap-1">
                                      {listPhones(phones).map((phone) => (
                                          <li key={phone.deviceId} className="flex flex-wrap items-center gap-2">
                                              <span className="w-40 font-medium">{getDeviceName(getDeviceType(phone.deviceId))}</span>
                                              <TrackingChip trackingColor={getChipLook(phone.latestMessage, phone.localizingSince, nowMs).trackingColor} label={getChipLook(phone.latestMessage, phone.localizingSince, nowMs).label} />
                                              <span className="text-xs text-purple-300">{phone.deviceId}</span>

                                          </li>
                                      ))}
                                  </ul>

                              </section>
                          </>
                    )}

                </main>
                <AboutFooter />
                </div>
      
  );
}




