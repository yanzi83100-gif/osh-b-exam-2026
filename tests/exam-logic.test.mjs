import assert from "node:assert/strict";
import test from "node:test";

import {
  advanceBeginnerGate,
  evaluateBeginnerGate,
  getScoreOutcome,
  gradeAnswers,
  reconcileWrongIds,
  scoreQuestion,
  selectFormalAcademicExam,
  selectQuestions,
  shuffleQuestions,
  tickTimer,
} from "../lib/exam-logic.mjs";

const single = {
  id: "T-001",
  type: "single",
  answer: ["B"],
  points: 1,
};

const multiple = {
  id: "T-002",
  type: "multiple",
  answer: ["A", "C"],
  points: 2,
};

const numeric = {
  id: "T-003",
  type: "numeric",
  numericAnswer: 48,
  tolerance: 0.05,
  points: 10,
};

test("single choice awards its points only for the exact answer", () => {
  assert.equal(scoreQuestion(single, ["B"]), 1);
  assert.equal(scoreQuestion(single, ["A"]), 0);
});

test("multiple choice requires an exact set regardless of click order", () => {
  assert.equal(scoreQuestion(multiple, ["C", "A"]), 2);
  assert.equal(scoreQuestion(multiple, ["A"]), 0);
  assert.equal(scoreQuestion(multiple, ["A", "B", "C"]), 0);
});

test("numeric answer accepts only the configured tolerance", () => {
  assert.equal(scoreQuestion(numeric, "48.04"), 10);
  assert.equal(scoreQuestion(numeric, "48.06"), 0);
  assert.equal(scoreQuestion(numeric, "not-a-number"), 0);
});

test("numeric tolerance includes both decimal boundary endpoints despite binary floating point", () => {
  const reverseNoise = { ...numeric, numericAnswer: 1.01, tolerance: 0.005 };
  assert.equal(scoreQuestion(reverseNoise, "1.005"), 10);
  assert.equal(scoreQuestion(reverseNoise, "1.015"), 10);
  assert.equal(scoreQuestion(reverseNoise, "1.0049"), 0);
  assert.equal(scoreQuestion(reverseNoise, "1.0151"), 0);
});

test("gradeAnswers returns weighted score and percentage", () => {
  const result = gradeAnswers(
    [single, multiple, numeric],
    { "T-001": ["B"], "T-002": ["A", "C"], "T-003": "48" },
  );

  assert.deepEqual(result, {
    earned: 13,
    total: 13,
    percentage: 100,
    correct: 3,
    incorrect: 0,
  });
});

test("non-gradable questions cannot score and are absent from score denominators", () => {
  const deleted = {
    ...single,
    id: "DELETED",
    sourceAnswer: ["B"],
    gradingStatus: "excluded-source-deleted",
    gradable: false,
  };

  assert.equal(scoreQuestion(deleted, ["B"]), 0);
  assert.deepEqual(gradeAnswers([deleted, multiple], { DELETED: ["B"], "T-002": ["A", "C"] }), {
    earned: 2,
    total: 2,
    percentage: 100,
    correct: 1,
    incorrect: 0,
  });
});

test("beginner gate requires four thresholds in order", () => {
  assert.deepEqual(evaluateBeginnerGate([76, 81, 86, 88]), {
    passed: true,
    completedRounds: 4,
    nextTarget: null,
  });
  assert.deepEqual(evaluateBeginnerGate([76, 79]), {
    passed: false,
    completedRounds: 1,
    nextTarget: 80,
  });
});

test("a failed beginner attempt stays on the same round target", () => {
  assert.deepEqual(advanceBeginnerGate([], 74), { scores: [], advanced: false, nextTarget: 75, passed: false });
  assert.deepEqual(advanceBeginnerGate([], 75), { scores: [75], advanced: true, nextTarget: 80, passed: false });
  assert.deepEqual(advanceBeginnerGate([75, 82, 86], 85), { scores: [75, 82, 86, 85], advanced: true, nextTarget: null, passed: true });
});

test("wrong-answer reconciliation removes corrected attempts and keeps unattempted errors", () => {
  assert.deepEqual(
    reconcileWrongIds(["A", "B", "C"], ["A", "D"], ["D"]),
    ["B", "C", "D"],
  );
});

test("formal academic exam follows the official 60 single and 20 multiple composition", () => {
  const professionalSingles = Array.from({ length: 60 }, (_, index) => ({ id: `PS-${index}`, type: "single", subjectCode: "22200" }));
  const professionalMultiples = Array.from({ length: 30 }, (_, index) => ({ id: `PM-${index}`, type: "multiple", subjectCode: "22200" }));
  const common = ["90006", "90007", "90008", "90009"].flatMap((subjectCode) =>
    Array.from({ length: 8 }, (_, index) => ({ id: `${subjectCode}-${index}`, type: "single", subjectCode })),
  );

  const selected = selectFormalAcademicExam([...professionalSingles, ...professionalMultiples, ...common], { random: () => 0.42 });

  assert.equal(selected.length, 80);
  assert.equal(selected.filter((item) => item.type === "single").length, 60);
  assert.equal(selected.filter((item) => item.type === "multiple").length, 20);
  for (const subjectCode of ["90006", "90007", "90008", "90009"]) {
    assert.equal(selected.filter((item) => item.subjectCode === subjectCode).length, 4);
  }
});

test("formal and practice selectors exclude non-gradable questions", () => {
  const deleted = {
    id: "DELETED",
    type: "single",
    subjectCode: "22200",
    stage: "must-pass",
    exam: "academic",
    status: "verified",
    lawReviewStatus: "reviewed-conflict",
    gradingStatus: "excluded-source-deleted",
    gradable: false,
  };
  const professionalSingles = Array.from({ length: 50 }, (_, index) => ({
    ...deleted,
    id: `PS-${index}`,
    gradingStatus: "gradable",
    gradable: true,
  }));
  const professionalMultiples = Array.from({ length: 25 }, (_, index) => ({
    ...professionalSingles[0], id: `PM-${index}`, type: "multiple",
  }));
  const common = ["90006", "90007", "90008", "90009"].flatMap((subjectCode) =>
    Array.from({ length: 5 }, (_, index) => ({
      ...professionalSingles[0], id: `${subjectCode}-${index}`, subjectCode,
    })),
  );
  const bank = [deleted, ...professionalSingles, ...professionalMultiples, ...common];

  assert.ok(!selectFormalAcademicExam(bank, { random: () => 0.42 }).some((item) => item.id === deleted.id));
  assert.ok(!selectQuestions(bank, {
    stage: "must-pass", exam: "academic", limit: bank.length, random: () => 0.42,
  }).some((item) => item.id === deleted.id));
});

test("shuffle uses the supplied random source instead of preserving source order", () => {
  assert.deepEqual(shuffleQuestions([1, 2, 3, 4], () => 0), [2, 3, 4, 1]);
});

test("timer expiration and score thresholds are explicit", () => {
  assert.deepEqual(tickTimer(1), { seconds: 0, expired: true });
  assert.deepEqual(tickTimer(61), { seconds: 60, expired: false });
  assert.deepEqual(getScoreOutcome(72, 85), { officialPass: true, safetyPass: false, safetyTarget: 85 });
  assert.deepEqual(getScoreOutcome(91, 90), { officialPass: true, safetyPass: true, safetyTarget: 90 });
});
