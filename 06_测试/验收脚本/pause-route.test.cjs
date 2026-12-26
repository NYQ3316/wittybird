"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { pauseRoute } = require("../../03_代码/src/ui/pause-route.js");

test("returns resume for Escape while the dialog is open", () => {
  assert.equal(pauseRoute("team", "MENU", true, "Escape", false), "resume");
  assert.equal(pauseRoute("review", "OPENING", true, "Escape", false), "resume");
});

test("ignores keys other than Escape while the dialog is open", () => {
  assert.equal(pauseRoute("team", "MENU", true, "Pause", false), "");
  assert.equal(pauseRoute("review", "OPENING", true, "Enter", false), "");
});

test("repeat keys always return an empty string", () => {
  for (const page of ["team", "review", "other"]) {
    for (const state of ["MENU", "OPENING", "INTRO", "REVEAL", "DROP", "SETTLE", "OTHER"]) {
      for (const key of ["Escape", "Pause", "Enter"]) {
        assert.equal(pauseRoute(page, state, false, key, true), "");
      }
    }
  }
  assert.equal(pauseRoute("team", "MENU", true, "Escape", true), "");
});

test("Escape and Pause route MENU to the matching page", () => {
  for (const key of ["Escape", "Pause"]) {
    assert.equal(pauseRoute("team", "MENU", false, key, false), "team");
    assert.equal(pauseRoute("review", "MENU", false, key, false), "review");
  }
});

test("Escape and Pause route active quiz states to quiz", () => {
  for (const state of ["OPENING", "INTRO", "REVEAL", "DROP", "SETTLE"]) {
    for (const page of ["team", "review", "other"]) {
      for (const key of ["Escape", "Pause"]) {
        assert.equal(pauseRoute(page, state, false, key, false), "quiz");
      }
    }
  }
});

test("unsupported pages and states return an empty string", () => {
  for (const page of ["other", "", null]) {
    assert.equal(pauseRoute(page, "MENU", false, "Escape", false), "");
  }

  for (const state of ["", "OTHER", "menu", null]) {
    assert.equal(pauseRoute("team", state, false, "Escape", false), "");
  }
});

test("unrecognized keys return an empty string", () => {
  for (const key of ["Enter", " ", "escape", "", null]) {
    assert.equal(pauseRoute("team", "MENU", false, key, false), "");
  }
});
