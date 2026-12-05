// R5.6 Go to next point

// which test point the robot goes to next

/** R5.6 a test point the operator can send the robot to */
export type GoToPoint = { test_point_id: string; label: string };

/** R5.6, robot's target / what /api/robot commands gives us */
export type RobotTarget = { test_point_id: string; test_point_label: string; destination_id: string; issued_at: string };

/** the test points in order */
export function sortPointsInOrder(unsortedPoints: GoToPoint[]): GoToPoint[] {

    const orderedPoints = unsortedPoints.slice();
    
    orderedPoints.sort((firstPoint, secondPoint) => firstPoint.label.localeCompare(secondPoint.label, undefined, { numeric: true }));
    // making sure the order is accurate
    
    return orderedPoints;

}

/** the test point after the last point target, null when there isnt any points */
export function nextOrderedPointId(orderedPoints: GoToPoint[], lastTargetPointId: string | null): string | null {

    if (orderedPoints.length === 0) {

        return null;

    }
    // no points at all, so there is nothing to pick
    // this has to come first or orderedPoints[0] crashes

    if (lastTargetPointId === null) {

        return orderedPoints[0].test_point_id;

    }
    // no target, so order starts at TP1

    for (let pointIndex = 0; pointIndex < orderedPoints.length; pointIndex++) {

        if (orderedPoints[pointIndex].test_point_id === lastTargetPointId) {

            let nextIndex = pointIndex + 1;
            // the point after the last target

            if (nextIndex === orderedPoints.length) {

                nextIndex = 0;

            }
            // after the last point we go back to the first one in the order

            return orderedPoints[nextIndex].test_point_id;
        
        }
    }

    return orderedPoints[0].test_point_id;
    // the last target isn't in this map
    // back to tp1

}

/** R5.6 Go to button message when /api/robot commands is unsuccessful */
export function goToProblemMessage(httpStatus: number, serverReason: string | undefined): string {

    if (httpStatus === 401) {

        return "Sign in with an operator or administrator account to send the robot.";

    }
    // if not signed in

    if (httpStatus === 403) {

        return "Your account needs the operator or administrator role to send the robot.";

    }
    // if signed in, but doesn't have clearance

    if (httpStatus === 409) {

        return "The robot phone has a target on another map.";

    }

    if (serverReason !== undefined && serverReason !== "") {

        return "Couldn't send the robot: " + serverReason;

    }
    // server explains

    return "Couldn't send the robot (error " + httpStatus + ").";

}

