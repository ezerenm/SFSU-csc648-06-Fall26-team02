// R5.6 Go to next point tests

// IMPORTS --------------------------------------------------------------------

import assert from "node:assert/strict";

import { test } from "node:test";

import { goToProblemMessage, nextOrderedPointId, sortPointsInOrder } from "../lib/spatial/robotGoTo";
// IMPORTS end ----------------------------------------------------------------


// TEST DATA ------------------------------------------------------------------

const testPointOne = { test_point_id: "tp-1", label: "TP1 Door" };
const testPointTwo = { test_point_id: "tp-2", label: "TP2 Back middle" };
const testPointThree = { test_point_id: "tp-3", label: "TP3 Back left" };

// TEST DATA end --------------------------------------------------------------


// TESTING --------------------------------------------------------------------

test("test points are sorted TP1, TP2, TP3 by label", () => {

    const sortedIds = sortPointsInOrder([testPointThree, testPointOne, testPointTwo]).map((onePoint) => onePoint.test_point_id);

    assert.deepEqual(sortedIds, ["tp-1", "tp-2", "tp-3"]);

});

test("with no target yet the loop starts at TP1", () => {

    assert.equal(nextOrderedPointId([testPointOne, testPointTwo, testPointThree], null), "tp-1");

});

test("after TP2 comes TP3, and after the last point it goes back to TP1", () => {

    assert.equal(nextOrderedPointId([testPointOne, testPointTwo, testPointThree], "tp-2"), "tp-3");

    assert.equal(nextOrderedPointId([testPointOne, testPointTwo, testPointThree], "tp-3"), "tp-1");

});

test("no test points means nothing to pick", () => {

    assert.equal(nextOrderedPointId([], null), null);
});

test("401, 403 and other errors have their own messages", () => {

    assert.equal(goToProblemMessage(401, undefined), "Sign in with an operator or administrator account to send the robot.");

    assert.equal(goToProblemMessage(403, "operator or administrator role required"), "Your account needs the operator or administrator role to send the robot.");

    assert.equal(goToProblemMessage(422, "invalid test point or destination"), "Couldn't send the robot: invalid test point or destination");

    assert.equal(goToProblemMessage(500, undefined), "Couldn't send the robot (error 500).");

});

// TESTING end ----------------------------------------------------------------