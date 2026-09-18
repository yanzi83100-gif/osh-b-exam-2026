import assert from "node:assert/strict";
import test from "node:test";

import { lawDrillQuestions } from "../lib/law-drill.mjs";

test("2026 current-law drill has 20 traceable fully explained questions", () => {
  assert.equal(lawDrillQuestions.length, 20);
  assert.equal(new Set(lawDrillQuestions.map((item) => item.id)).size, 20);
  for (const question of lawDrillQuestions) {
    assert.equal(question.status, "verified", question.id);
    assert.equal(question.explanationStatus, "full", question.id);
    assert.equal(question.sourceGrade, "A", question.id);
    assert.match(question.sourceUrl, /^https:\/\/www\.osha\.gov\.tw\//, question.id);
    assert.ok(question.answer.every((id) => question.options.some((option) => option.id === id)), question.id);
    assert.ok(question.explanation.length >= 20, question.id);
  }
});
