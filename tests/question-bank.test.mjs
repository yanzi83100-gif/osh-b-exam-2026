import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

import { isGradableQuestion, scoreQuestion, selectFormalAcademicExam } from "../lib/exam-logic.mjs";
import {
  getAcademicExplanationCoverage,
  officialAcademicQuestions,
  officialAcademicSourceInventory,
  verifiedQuestions,
} from "../lib/questions.mjs";

async function createOfflineRuntime() {
  const html = await readFile(new URL("../public/osh-b-offline.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/giu)];
  assert.equal(scripts.length, 1, "offline artifact must contain exactly one inline script");

  const elements = new Map();
  const context = vm.createContext({
    clearInterval() {},
    document: {
      createElement() { return {}; },
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, { options: [], value: "all" });
        return elements.get(id);
      },
      querySelectorAll() { return []; },
    },
    localStorage: { getItem() { return null; }, setItem() {} },
    scrollTo() {},
    setInterval() { return 1; },
  }, {
    codeGeneration: { strings: false, wasm: false },
  });
  new vm.Script(scripts[0][1]).runInContext(context, { timeout: 5_000 });
  return context;
}

function readOfflineValue(context, expression) {
  return JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, context, { timeout: 5_000 }));
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

test("verified bank contains only unique, traceable, reviewed questions", () => {
  assert.ok(verifiedQuestions.length >= 26);
  assert.equal(new Set(verifiedQuestions.map((item) => item.id)).size, verifiedQuestions.length);

  for (const question of verifiedQuestions) {
    assert.equal(question.status, "verified", question.id);
    assert.match(question.verifiedAt, /^2026-08-18$/, question.id);
    assert.match(question.sourceUrl, /^https:\/\//, question.id);
    assert.ok(question.sourceTitle.length > 3, question.id);
    assert.ok(question.explanation.length > 15, question.id);
  }
});

test("official academic bank can assemble the complete licensed exam blueprint", () => {
  assert.equal(new Set(officialAcademicQuestions.map((item) => item.id)).size, officialAcademicQuestions.length);
  assert.ok(officialAcademicQuestions.filter((item) => item.subjectCode === "22200" && item.type === "single").length >= 44);
  assert.ok(officialAcademicQuestions.filter((item) => item.subjectCode === "22200" && item.type === "multiple").length >= 20);

  for (const subjectCode of ["90006", "90007", "90008", "90009"]) {
    assert.ok(officialAcademicQuestions.filter((item) => item.subjectCode === subjectCode).length >= 4, subjectCode);
  }

  for (const question of officialAcademicQuestions) {
    assert.equal(question.exam, "academic", question.id);
    assert.match(question.sourceUrl, /^https:\/\/owinform\.wdasec\.gov\.tw\//, question.id);
    assert.ok(["A", "B"].includes(question.sourceGrade), question.id);
    assert.ok(Array.isArray(question.answer) && question.answer.length > 0, question.id);
    assert.equal(question.options.length, 4, question.id);
    assert.ok(question.answer.every((answer) => question.options.some((option) => option.id === answer)), question.id);
    assert.doesNotMatch(question.prompt, /如下圖(?:示)?/, question.id);
    assert.ok(question.sourceVersion.length > 2, question.id);
    assert.ok(["full", "full-v2", "official-answer-only"].includes(question.explanationStatus), question.id);
  }
});

test("all official academic questions are release-ready full-v2 records", () => {
  const coverage = getAcademicExplanationCoverage(officialAcademicQuestions);

  assert.equal(officialAcademicQuestions.length, 1328);
  assert.equal(officialAcademicQuestions.filter((question) => question.explanationStatus === "full-v2").length, 1328);
  assert.equal(coverage.fullV2, 1328);
  assert.equal(coverage.incomplete, 0);
  assert.deepEqual(coverage.status, { "full-v2": 1328 });

  assert.equal(officialAcademicSourceInventory.total, 1330);
  assert.equal(officialAcademicSourceInventory.renderableTotal, 1328);
  assert.equal(officialAcademicSourceInventory.nonRenderable, 2);
});

test("real formal exams keep the official 80-question blueprint and never leak excluded records", () => {
  const unsafeIds = new Set(officialAcademicQuestions
    .filter((question) => (
      question.gradable === false
      || question.gradingStatus.startsWith("excluded-")
      || question.lawReviewStatus === "pending-2026"
    ))
    .map((question) => question.id));
  assert.ok(unsafeIds.size > 0, "release corpus must retain audited exclusions");

  const randomCases = [
    ["edge-0", () => 0],
    ["edge-1", () => 0.999999],
    ...Array.from({ length: 32 }, (_, index) => [`seed-${index + 1}`, seededRandom(index + 1)]),
  ];
  for (const [label, random] of randomCases) {
    const selected = selectFormalAcademicExam(officialAcademicQuestions, { random });
    assert.equal(selected.length, 80, `formal total at ${label}`);
    assert.equal(new Set(selected.map((question) => question.id)).size, 80, `formal IDs at ${label}`);
    assert.equal(selected.filter((question) => question.type === "single").length, 60);
    assert.equal(selected.filter((question) => question.type === "multiple").length, 20);
    assert.equal(selected.filter((question) => question.subjectCode === "22200" && question.type === "single").length, 44);
    assert.equal(selected.filter((question) => question.subjectCode === "22200" && question.type === "multiple").length, 20);
    for (const subjectCode of ["90006", "90007", "90008", "90009"]) {
      assert.equal(selected.filter((question) => question.subjectCode === subjectCode && question.type === "single").length, 4);
    }
    assert.equal(selected.some((question) => unsafeIds.has(question.id)), false, `unsafe leak at ${label}`);
  }
});

test("offline runtime preserves every serialized academic question field", async () => {
  const context = await createOfflineRuntime();
  const offlineQuestions = readOfflineValue(context, "BANK.academic");
  const onlineQuestions = JSON.parse(JSON.stringify(officialAcademicQuestions));

  assert.deepEqual(offlineQuestions, onlineQuestions);
});

test("offline inline formal selector executes the online historical 80-question contract", async () => {
  const context = await createOfflineRuntime();
  const offlineEligibility = new Map(readOfflineValue(
    context,
    "BANK.academic.map(question=>[question.id,historical(question)])",
  ));

  for (const question of officialAcademicQuestions) {
    const expected = question.sourceStatus !== "deleted" && question.lawReviewStatus !== "pending-2026" && (
      isGradableQuestion(question) || (question.lawReviewStatus === "reviewed-conflict" && Array.isArray(question.answer) && question.answer.length > 0)
    );
    assert.equal(offlineEligibility.get(question.id), expected, question.id);
  }

  for (const randomValue of [0, 0.01, 0.25, 0.42, 0.73, 0.999999]) {
    const offlineIds = readOfflineValue(
      context,
      `(Math.random=()=>${randomValue},formal().map(question=>question.id))`,
    );
    const onlineIds = selectFormalAcademicExam(officialAcademicQuestions, {
      random: () => randomValue,
      gradingMode: "historical-official",
    }).map((question) => question.id);
    assert.deepEqual(offlineIds, onlineIds, `formal selector parity at random=${randomValue}`);
    assert.equal(offlineIds.every((id) => offlineEligibility.get(id)), true, `offline excluded leak at random=${randomValue}`);
  }
});

test("offline inline points matches online scoring for every academic option subset", async () => {
  const context = await createOfflineRuntime();
  const offlineCasesByQuestion = new Map(readOfflineValue(
    context,
    `BANK.academic.map(question=>{
      const optionIds=question.options.map(option=>option.id);
      const selections=Array.from(
        {length:2**optionIds.length},
        (_,mask)=>optionIds.filter((_,index)=>mask&(1<<index)),
      );
      return[question.id,selections.map(selection=>{
        answers[question.id]=selection;
        return[selection,points(question)];
      })];
    })`,
  ));

  for (const question of officialAcademicQuestions) {
    const optionIds = question.options.map((option) => option.id);
    const expectedSelections = Array.from(
      { length: 2 ** optionIds.length },
      (_, mask) => optionIds.filter((_, index) => mask & (1 << index)),
    );
    const offlineCases = offlineCasesByQuestion.get(question.id);
    assert.equal(offlineCases.length, expectedSelections.length, question.id);
    for (let index = 0; index < expectedSelections.length; index += 1) {
      const [offlineSelection, offlineScore] = offlineCases[index];
      const expectedSelection = expectedSelections[index];
      assert.deepEqual(offlineSelection, expectedSelection, `${question.id} subset ${index}`);
      assert.equal(offlineScore, scoreQuestion(question, expectedSelection), `${question.id} subset ${index}`);
    }
  }
});
