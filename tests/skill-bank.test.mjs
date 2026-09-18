import assert from "node:assert/strict";
import test from "node:test";

import { validateSkillQuestion } from "../lib/skill/schema.mjs";
import { skillSourceRegistry } from "../lib/skill/source-registry.mjs";
import { calculateFormula } from "../lib/skill/formulas.mjs";
import { recalculateSkillAnswer, skillFormulaCatalog, skillFormulaQuestions } from "../lib/skill-bank.mjs";

test("skill formula bank has traceable generated drills with reproducible answers", () => {
  assert.equal(skillFormulaQuestions.length, 390);
  assert.equal(new Set(skillFormulaQuestions.map((item) => item.id)).size, 390);
  assert.ok(skillFormulaCatalog.length >= 5);

  for (const question of skillFormulaQuestions) {
    assert.equal(question.exam, "skill", question.id);
    assert.equal(question.type, "numeric", question.id);
    assert.equal(question.status, "verified", question.id);
    assert.match(question.sourceUrl, /^https:\/\//, question.id);
    assert.ok(Number.isFinite(question.numericAnswer), question.id);
    assert.equal(question.numericAnswer, recalculateSkillAnswer(question), question.id);
    assert.equal(question.numericAnswer, calculateFormula(question.formulaKey, question.variables), question.id);
    assert.ok(question.explanation.includes("＝"), question.id);
    assert.equal(question.origin, "formula-generated", question.id);
    assert.ok(question.formulaCard && typeof question.formulaCard === "object", question.id);
    assert.ok(Array.isArray(question.solutionSteps) && question.solutionSteps.length >= 5, question.id);
    assert.ok(question.verification && typeof question.verification === "object", question.id);
    assert.ok(question.quickTip.length > 0, question.id);
    assert.ok(question.lossWarning.length > 0, question.id);
    assert.ok(question.sourceRefs.every((source) => source.locator.length > 0), question.id);
    assert.equal(validateSkillQuestion(question, skillSourceRegistry).valid, true, question.id);
  }
});

test("structured migration preserves all legacy IDs, answers, and stage assignments", () => {
  assert.deepEqual(skillFormulaQuestions.slice(0, 5).map(({ id, numericAnswer, stage }) => ({ id, numericAnswer, stage })), [
    { id: "SG-FR-001", numericAnswer: 2, stage: "beginner" },
    { id: "SG-SR-001", numericAnswer: 26, stage: "beginner" },
    { id: "SG-IDX-001", numericAnswer: 0.1, stage: "beginner" },
    { id: "SG-FRR-001", numericAnswer: 1, stage: "beginner" },
    { id: "SG-SRR-001", numericAnswer: 5, stage: "beginner" },
  ]);
  assert.deepEqual(skillFormulaQuestions.slice(245, 250).map(({ id, numericAnswer, stage }) => ({ id, numericAnswer, stage })), [
    { id: "SG-FR-050", numericAnswer: 12.5, stage: "must-pass" },
    { id: "SG-SR-050", numericAnswer: 40, stage: "must-pass" },
    { id: "SG-IDX-050", numericAnswer: 1.22, stage: "must-pass" },
    { id: "SG-FRR-050", numericAnswer: 50, stage: "must-pass" },
    { id: "SG-SRR-050", numericAnswer: 250, stage: "must-pass" },
  ]);
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(skillFormulaQuestions, ({ stage }) => stage)).map(([stage, questions]) => [stage, questions.length])),
    { beginner: 110, stable: 170, "must-pass": 110 },
  );
});

test("every migrated drill carries a question-specific numeric verification", () => {
  const firstByFormula = Object.fromEntries(
    ["fr", "sr", "index", "fr-reverse", "sr-reverse"].map((formulaKey) => [
      formulaKey,
      skillFormulaQuestions.find((question) => question.formulaKey === formulaKey),
    ]),
  );

  assert.match(firstByFormula.fr.verification.detail, /1×1,000,000÷500,000＝2\.000000.*誤差＝0\.000000/u);
  assert.match(firstByFormula.sr.verification.detail, /13×1,000,000÷500,000＝26\.000000.*誤差＝0\.000000/u);
  assert.match(firstByFormula.index.verification.detail, /0\.100399.*10\.08.*FR 0\.63×SR 16\.00＝10\.08/u);
  assert.match(firstByFormula["fr-reverse"].verification.detail, /1\.00×1,000,000÷500,000＝2\.00/u);
  assert.match(firstByFormula["sr-reverse"].verification.detail, /未四捨五入日數：10\.00×500,000÷1,000,000＝5\.000000.*差值＝0\.000000/u);

  for (const formulaKey of Object.keys(firstByFormula)) {
    const family = skillFormulaQuestions.filter((question) => question.formulaKey === formulaKey);
    assert.equal(new Set(family.map((question) => JSON.stringify(question.verification))).size, 50, formulaKey);
    assert.ok(family.every((question) => question.verification.result.length > 0), formulaKey);
  }

  const thirdIndex = skillFormulaQuestions.find((question) => question.id === "SG-IDX-003");
  assert.match(thirdIndex.verification.detail, /0\.146151²×1,000＝21\.36.*FR 0\.89×SR 24\.00＝21\.36/u);
});

test("schema rejects replacing a concrete verification with a generic reminder", () => {
  const question = structuredClone(skillFormulaQuestions[0]);
  question.verification = { method: "公式反算與量綱檢查", detail: "先確認分子是人次、分母是工時。", result: "一致" };
  const validation = validateSkillQuestion(question, skillSourceRegistry);
  assert.equal(validation.valid, false);
  assert.match(validation.errors.join(" "), /verification.*題值/u);
});
