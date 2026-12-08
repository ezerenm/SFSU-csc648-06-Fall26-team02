"use client";

// R5.6 Go to next point: the operator sends the robot phone to a test point

// IMPORTS --------------------------------------------------------------------

import { useEffect, useState } from "react";
// react memory and side tasks

import type { TestPointOption } from "@/lib/spatial/contracts";
// the test points from /api/graph

import { goToProblemMessage, nextOrderedPointId, sortPointsInOrder, type GoToPoint, type RobotTarget } from "@/lib/spatial/robotGoTo";
// the order, the next point, and the error messages

// IMPORTS end ----------------------------------------------------------------

type RobotGoToPanelProps = {
    // what the operator page passes in

    mapVersionId: string;
    // the current map we're on (SEIC 210)

    testPoints: TestPointOption[];
    // every test point on this map

    robotDeviceId: string | null;
    // the robot phone, null if it hasnt sent anything yet

    accessToken: string;
    // the signed in operator's token, empty if they cant send
};

const buttonStyles = `
	font-semibold
    text-[120%] text-[#345598] dark:text-[#a9c4ff] 
	w-full px-4 py-2.5
	bg-transparent bg-linear-135
	from-[#6788cb] dark:from-[#274072]
	hover:from-[#416bbe] dark:hover:from-[#345598]
    transition duration-200 ease-out
	hover:cursor-pointer
`;

const selectStyles = `
    border border-white/20 
    font-bold text-black dark:text-white
    bg-white/10 
    hover:bg-white/20
    px-3 py-2
    transition duration-200 ease-out
`;
const optionStyles = `
    text-gray-900
`;

export default function RobotGoToPanel({ mapVersionId, testPoints, robotDeviceId, accessToken }: RobotGoToPanelProps) {

    // Memory -------------------------

    const [currentTarget, setCurrentTarget] = useState<RobotTarget | null>(null);
    // where the robot is going right now or just null when it has no target

    const [lastTargetPointId, setLastTargetPointId] = useState<string | null>(null);
    // the last point we sent it to, so we know which one is next

    const [chosenPointId, setChosenPointId] = useState("");
    // the point the operator picked in the dropdown, empty means use the next one

    const [goToProblemText, setGoToProblemText] = useState<string | null>(null);
    // why sending failed

    const [goToIsSending, setGoToIsSending] = useState(false);
    // true while we wait for the server

    // Memory end ---------------------

    // Current target -----------------

    useEffect(() => {
        // asking the server for the robots current target

        if (robotDeviceId === null) {

            return;
            // there is no robot phone so we dont ask anything

        }

        const robotIdForPanel = robotDeviceId;
        
        async function readPanelTarget() {

            const panelTargetResponse = await fetch("/api/robot-commands?device_id=" + encodeURIComponent(robotIdForPanel) + "&map_version_id=" + mapVersionId);
            // the public route and the only pending target

            if (!panelTargetResponse.ok) {

                return;
                // try again

            }

            const panelTargetAnswer = await panelTargetResponse.json();
            
            setCurrentTarget(panelTargetAnswer.command ?? null);
            // null after the robot arrives

            if (panelTargetAnswer.command) {

                setLastTargetPointId(panelTargetAnswer.command.test_point_id);
                // remember it so the next point is the one after

            }
        }

        void readPanelTarget();
        // ask once

        const panelTargetTimer = setInterval(readPanelTarget, 3000);
        // ask every 3 seconds

        return () => clearInterval(panelTargetTimer);
        // stop asking when the page is closed

    }, [robotDeviceId, mapVersionId]);

    // Current target end -------------

    // Next point -----------------------

    const panelOrderedPoints: GoToPoint[] = sortPointsInOrder(testPoints.filter((onePoint) => onePoint.purpose === "evaluation" && !onePoint.is_synthetic));
    // only real evaluation points, in TP1 to TP6 order

    const nextPointId = nextOrderedPointId(panelOrderedPoints, lastTargetPointId);
    // the point after the last target

    let pickedPointId = chosenPointId;
    // what the dropdown shows

    if (pickedPointId === "" && nextPointId !== null) {

        pickedPointId = nextPointId;
        // nothing picked by hand, so preselect the next point

    }

    let pickedPointLabel = "";
    // the name on the button

    for (const onePoint of panelOrderedPoints) {

        if (onePoint.test_point_id === pickedPointId) {

            pickedPointLabel = onePoint.label;

        }
    }

    // Next point end -------------------

    // Go to button -------------------

    async function sendRobotToPoint() {
        // R5.6 saves go to command through /api/robot-commands

        setGoToProblemText(null);
        // clear old message

        if (robotDeviceId === null) {

            setGoToProblemText("No robot phone is sending yet.");

            return;
            // the command goes to one phone, so we need the robot phone first

        }

        if (accessToken === "") {

            setGoToProblemText(goToProblemMessage(401, undefined));

            return;
            // only operators and admins can send the robot

        }

        setGoToIsSending(true);
        // the button says Sending...

        const goToResponse = await fetch("/api/robot-commands", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
            body: JSON.stringify({ device_id: robotDeviceId, test_point_id: pickedPointId }),
        });
        // the database checks the operator role and saves one target per phone

        const goToAnswer = await goToResponse.json().catch(() => ({}));
        // the new target, or { reason }

        setGoToIsSending(false);
        // done waiting

        if (!goToResponse.ok) {

            setGoToProblemText(goToProblemMessage(goToResponse.status, goToAnswer.reason));

            return;
            // 401 not signed in, 403 wrong role, 409 other map, 422 bad point

        }

        setCurrentTarget(goToAnswer);
        // show it right away, the timer keeps it fresh

        setLastTargetPointId(goToAnswer.test_point_id);
        // so the dropdown moves on to the next point

        setChosenPointId("");
        // go back to the automatic next point

    }

    // Go to button end ---------------

    return (

        <section aria-label="Send the robot" className="space-y-2 bg-[#8da6d8] dark:bg-[#0b1220] p-3">
            {/* R5.6 Go to next point */}

            <h2 className="font-semibold text-[#345598] dark:text-[#a9c4ff]">Send the robot</h2>

            <p className="text-sm text-[#4d4d4d] dark:text-[#9fb0c6]">
                {robotDeviceId === null ? "No robot phone is sending yet." : currentTarget ? "Going to " + currentTarget.test_point_label : "No target right now."}
            </p>
            {/* where the robot is going */}

            <hr className="border-[#6f91c3] dark:border-[#1b2a40] border-2 w-full"/>
            <label className="flex flex-col gap-1 text-sm text-[#4d4d4d] dark:text-[#9fb0c6]">
                <span>Next test point</span>
                <select className={selectStyles} value={pickedPointId} onChange={(event) => setChosenPointId(event.target.value)}>
                    {panelOrderedPoints.map((onePoint) => 
                        <option key={onePoint.test_point_id} value={onePoint.test_point_id} className={optionStyles}>
                            {onePoint.label}
                        </option>
                    )}
                </select>
            </label>
            {/* preselected in order, the operator can still pick another */}

            <button type="button" onClick={sendRobotToPoint} disabled={goToIsSending || pickedPointId === ""}
                className={buttonStyles}>
                {goToIsSending ? "Sending..." : "Go to " + pickedPointLabel}
            </button>
            {/* SFSU gold */}

            {goToProblemText && <p role="alert" className="text-sm font-medium text-[#990026] dark:text-[#ff668c]">Error: {goToProblemText}</p>}
            {/* why it failed */}

        </section>
    );
}