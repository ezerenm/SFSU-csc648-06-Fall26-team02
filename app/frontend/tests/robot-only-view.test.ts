// M5 robot-only view tests

// IMPORTS --------------------------------------------------------------------

import assert from "node:assert/strict";

import { test } from "node:test";

import { isPhoneShownInView } from "../lib/spatial/robotOnlyView";

// IMPORTS end ----------------------------------------------------------------

// TESTING --------------------------------------------------------------------

test("normal view shows every phone", () => {

    assert.equal(isPhoneShownInView("iphone-sumit", false, "iphone-daksh"), true);

});

test("robot only keeps the robot phone", () => {

    assert.equal(isPhoneShownInView("iphone-daksh", true, "iphone-daksh"), true);

});

test("robot only hides the visitor phone", () => {

    assert.equal(isPhoneShownInView("iphone-sumit", true, "iphone-daksh"), false);

});

test("robot only with no robot phone shows nothing", () => {

    assert.equal(isPhoneShownInView("iphone-sumit", true, null), false);

});

// TESTING end ----------------------------------------------------------------