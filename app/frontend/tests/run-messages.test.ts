// R11.1 Run message tests

// IMPORTS --------------------------------------------------------------------

import assert from "node:assert/strict";

import { test } from "node:test";

import { runProblemMessage } from "../lib/spatial/runMessages";

// IMPORTS end ----------------------------------------------------------------


// TESTING --------------------------------------------------------------------

test("401 asks the user to sign in", () => {

    assert.equal(runProblemMessage("start", 401, "sign in required"), "Sign in to start a run.");

});

test("403 explains which roles can run", () => {

    assert.equal(runProblemMessage("stop", 403, undefined), "Your account needs to be a developer, operator, or administrator role to stop a run.");

});

test("409 on start means the phone already has a run", () => {

    assert.equal(runProblemMessage("start", 409, "this device already has an active run"), "A run is already in progress. Stop it before starting a new one.");

});

test("other errors show the server's reason, or the status when there is none", () => {

    assert.equal(runProblemMessage("stop", 409, "run state changed, try again"), "Could not stop the run: run state changed, try again");

    assert.equal(runProblemMessage("start", 500, undefined), "Could not start the run (error 500).");

});

// TESTING end ----------------------------------------------------------------