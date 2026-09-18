import test from "node:test";
import assert from "node:assert/strict";
import { skillScenarioQuestions, validateScenarioQuestion } from "../lib/skill/scenario-schema.mjs";

test("ten non-calculation domains contribute ten source-backed scenarios each", () => {
  assert.equal(skillScenarioQuestions.length, 100);
  const counts = {};
  for (const question of skillScenarioQuestions) {
    assert.deepEqual(validateScenarioQuestion(question), [], question.id);
    counts[question.skillDomain] = (counts[question.skillDomain] ?? 0) + 1;
  }
  assert.equal(Object.keys(counts).length, 10);
  assert.ok(Object.values(counts).every((count) => count === 10));
});

test("scenario scoring is exact and never presented as a confidential official item", () => {
  const ids = new Set(); const sourceIds = new Set();
  for (const question of skillScenarioQuestions) {
    assert.equal(question.scoringPoints.reduce((sum, point) => sum + point.points, 0), 10, question.id);
    assert.equal(question.origin, "official-reference-derived-scenario");
    assert.equal(question.officialStatus, "self-authored-scenario");
    assert.match(question.versionNote, /非保密原題/);
    assert.ok(!ids.has(question.id)); ids.add(question.id);
    assert.ok(!sourceIds.has(question.sourceQuestionId)); sourceIds.add(question.sourceQuestionId);
  }
});

