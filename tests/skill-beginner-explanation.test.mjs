import test from "node:test";
import assert from "node:assert/strict";
import { skillFormulaQuestions } from "../lib/skill-bank.mjs";
import { buildSkillBeginnerExplanation, validateSkillBeginnerExplanation } from "../lib/skill/beginner-explanation.mjs";

test("all 390 recalculable questions produce complete zero-basis explanations", () => {
  assert.equal(skillFormulaQuestions.length, 390);
  for (const question of skillFormulaQuestions) {
    const explanation = buildSkillBeginnerExplanation(question);
    assert.deepEqual(validateSkillBeginnerExplanation(question, explanation), []);
    assert.ok(explanation.plainMeaning.length >= 20, question.id);
    assert.ok(explanation.analogy.length >= 12, question.id);
    assert.deepEqual(explanation.slowSteps, question.solutionSteps);
  }
});

test("every skill domain receives an explicit beginner explanation", () => {
  const domains = new Set(skillFormulaQuestions.map((question) => question.skillDomain));
  const explained = new Set(skillFormulaQuestions.map((question) => buildSkillBeginnerExplanation(question).domain));
  assert.deepEqual(explained, domains);
  assert.equal(domains.size, 8);
});

