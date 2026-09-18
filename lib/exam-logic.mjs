function normalizeSelection(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(String))].sort();
}

export function scoreQuestion(question, answer) {
  if (!isGradableQuestion(question)) return 0;

  if (question.type === "numeric") {
    const value = Number(answer);
    if (!Number.isFinite(value)) return 0;
    const tolerance = Number(question.tolerance ?? 0);
    const expected = Number(question.numericAnswer);
    const difference = Math.abs(value - expected);
    const floatingPointSlack = Number.EPSILON * Math.max(1, Math.abs(value), Math.abs(expected), Math.abs(tolerance)) * 8;
    return difference <= tolerance + floatingPointSlack
      ? question.points
      : 0;
  }

  const expected = normalizeSelection(question.answer);
  const actual = normalizeSelection(answer);
  const exact =
    expected.length === actual.length &&
    expected.every((item, index) => item === actual[index]);
  return exact ? question.points : 0;
}

export function gradeAnswers(questions, answers) {
  let earned = 0;
  let total = 0;
  let correct = 0;
  let gradableCount = 0;

  for (const question of questions) {
    if (!isGradableQuestion(question)) continue;
    gradableCount += 1;
    total += question.points;
    const score = scoreQuestion(question, answers[question.id]);
    earned += score;
    if (score === question.points) correct += 1;
  }

  return {
    earned,
    total,
    percentage: total === 0 ? 0 : Math.round((earned / total) * 100),
    correct,
    incorrect: gradableCount - correct,
  };
}

export function evaluateBeginnerGate(roundScores) {
  const thresholds = [75, 80, 85, 85];
  let completedRounds = 0;

  for (let index = 0; index < thresholds.length; index += 1) {
    if (Number(roundScores[index]) >= thresholds[index]) completedRounds += 1;
    else break;
  }

  return {
    passed: completedRounds === thresholds.length,
    completedRounds,
    nextTarget:
      completedRounds === thresholds.length ? null : thresholds[completedRounds],
  };
}

export function advanceBeginnerGate(passedScores, attemptScore) {
  const scores = Array.isArray(passedScores) ? passedScores.slice(0, 4) : [];
  const thresholds = [75, 80, 85, 85];
  const nextTarget = thresholds[scores.length] ?? null;
  const advanced = nextTarget !== null && Number(attemptScore) >= nextTarget;
  if (advanced) scores.push(Number(attemptScore));
  const gate = evaluateBeginnerGate(scores);
  return { scores, advanced, nextTarget: gate.nextTarget, passed: gate.passed };
}

export function reconcileWrongIds(existingWrongIds, attemptedIds, currentWrongIds) {
  const attempted = new Set(attemptedIds);
  const remaining = existingWrongIds.filter((id) => !attempted.has(id));
  return [...new Set([...remaining, ...currentWrongIds])];
}

export function shuffleQuestions(items, random = Math.random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function takeOrThrow(pool, count, label, random) {
  if (pool.length < count) {
    throw new Error(`${label}題數不足：需要 ${count} 題，目前 ${pool.length} 題`);
  }
  return shuffleQuestions(pool, random).slice(0, count);
}

function prepareSelectableQuestion(question, gradingMode) {
  if (question.lawReviewStatus === "pending-2026") return null;
  if (gradingMode === "historical-official") {
    if (question.sourceStatus === "deleted") return null;
    if (question.lawReviewStatus === "reviewed-conflict") {
      if (!classifyLawConflict(question).gradableInHistoricalMode) return null;
    } else if (!isGradableQuestion(question)) return null;
    return { ...question, gradable: true, gradingStatus: "gradable", gradingMode };
  }
  return isGradableQuestion(question) ? question : null;
}

export function selectFormalAcademicExam(questions, { random = Math.random, gradingMode } = {}) {
  const eligible = questions.map((question) => prepareSelectableQuestion(question, gradingMode)).filter(Boolean);
  const professional = eligible.filter((question) => question.subjectCode === "22200");
  const selected = [
    ...takeOrThrow(professional.filter((question) => question.type === "single"), 44, "22200 專業單選", random),
    ...takeOrThrow(professional.filter((question) => question.type === "multiple"), 20, "22200 專業複選", random),
  ];

  for (const subjectCode of ["90006", "90007", "90008", "90009"]) {
    selected.push(...takeOrThrow(
      eligible.filter((question) => question.subjectCode === subjectCode && question.type === "single"),
      4,
      `${subjectCode} 共同科目`,
      random,
    ));
  }

  return shuffleQuestions(selected, random);
}

export function tickTimer(seconds) {
  const next = Math.max(0, Number(seconds) - 1);
  return { seconds: next, expired: next === 0 };
}

export function getScoreOutcome(score, safetyTarget) {
  const percentage = Number(score);
  const target = Number(safetyTarget);
  return {
    officialPass: percentage >= 60,
    safetyPass: percentage >= target,
    safetyTarget: target,
  };
}

export function selectQuestions(questions, { stage, exam, limit = 10, random = Math.random, gradingMode }) {
  const pool = questions.map((question) => prepareSelectableQuestion(question, gradingMode)).filter(Boolean).filter(
    (question) =>
      question.status === "verified" &&
      question.exam === exam &&
      (question.stage === stage || stage === "must-pass"),
  );
  return shuffleQuestions(pool, random).slice(0, Math.max(1, limit));
}

export function selectWrongReviewQuestions(
  questions,
  wrongIds,
  { limit = 20, random = Math.random } = {},
) {
  const persistedIds = new Set(Array.isArray(wrongIds) ? wrongIds : []);
  const pool = questions.filter((question) => (
    persistedIds.has(question.id) &&
    question.exam === "academic" &&
    isGradableQuestion(question) &&
    question.lawReviewStatus !== "pending-2026"
  ));
  return shuffleQuestions(pool, random).slice(0, Math.max(0, limit));
}

export function isGradableQuestion(question) {
  return question?.gradable !== false && !String(question?.gradingStatus ?? "").startsWith("excluded-");
}
import { classifyLawConflict } from "./law/conflict-classification.mjs";
