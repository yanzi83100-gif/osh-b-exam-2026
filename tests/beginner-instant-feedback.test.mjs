import test from "node:test";
import assert from "node:assert/strict";
import { canRevealBeginnerFeedback, confirmBeginnerAnswer } from "../lib/beginner-instant-feedback.mjs";

test("beginner feedback stays hidden until a non-empty answer is confirmed", () => {
  const initial = [];
  assert.equal(canRevealBeginnerFeedback({ stage: "beginner", confirmedIds: initial, questionId: "Q1" }), false);
  assert.deepEqual(confirmBeginnerAnswer(initial, "Q1", []), initial);
  const confirmed = confirmBeginnerAnswer(initial, "Q1", ["B"]);
  assert.equal(canRevealBeginnerFeedback({ stage: "beginner", confirmedIds: confirmed, questionId: "Q1" }), true);
  assert.deepEqual(initial, []);
});

test("stable and must-pass never reveal per-question feedback", () => {
  for (const stage of ["stable", "must-pass"]) {
    assert.equal(canRevealBeginnerFeedback({ stage, confirmedIds: ["Q1"], questionId: "Q1" }), false);
  }
});

