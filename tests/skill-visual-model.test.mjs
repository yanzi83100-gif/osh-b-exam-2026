import test from "node:test";
import assert from "node:assert/strict";
import { skillFormulaQuestions } from "../lib/skill-bank.mjs";
import { buildSkillVisualModel, validateSkillVisualModel } from "../lib/skill/visual-model.mjs";

test("every domain and problem type produces an exact offline-safe visual model", () => {
  const kinds = new Set();
  for (const question of skillFormulaQuestions) {
    const model = buildSkillVisualModel(question);
    assert.deepEqual(validateSkillVisualModel(question, model), []);
    assert.match(model.title, /\S/);
    assert.ok(model.nodes.length >= 2, question.id);
    assert.ok(model.links.length >= 1, question.id);
    assert.ok(model.nodes.every((node) => Number.isFinite(node.x) && Number.isFinite(node.y)));
    kinds.add(model.kind);
  }
  assert.equal(kinds.size, 8);
});

