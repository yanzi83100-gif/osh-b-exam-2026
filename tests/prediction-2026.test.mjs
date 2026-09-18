import test from "node:test";
import assert from "node:assert/strict";
import { predictionQuestions2026, validatePredictionQuestion } from "../lib/prediction/schema.mjs";

test("2026 prediction mode contains 100 independently sourced practice questions", () => {
  assert.equal(predictionQuestions2026.length, 100);
  const ids = new Set(); const sourceConcepts = new Set();
  for (const question of predictionQuestions2026) {
    assert.deepEqual(validatePredictionQuestion(question), [], question.id);
    assert.ok(!ids.has(question.id)); ids.add(question.id);
    assert.ok(!sourceConcepts.has(question.sourceConceptId)); sourceConcepts.add(question.sourceConceptId);
  }
});

test("predictions expose their basis and never claim to be official or guaranteed", () => {
  assert.equal(predictionQuestions2026.filter((question) => question.predictionBasis.signals.some((signal) => signal.type === "2026-law-change")).length, 20);
  for (const question of predictionQuestions2026) {
    assert.equal(question.officialStatus, "non-official-prediction");
    assert.match(question.versionNote, /不保證命中/);
    assert.ok(["high", "medium"].includes(question.confidence));
    assert.ok(question.predictionBasis.signals.length >= 1);
  }
});

