import assert from "node:assert/strict";
import test from "node:test";

import { currentLawQuestions, skillPracticeQuestions } from "../lib/questions.mjs";

async function loadReviewPresentation() {
  try {
    return await import("../lib/review-presentation.mjs");
  } catch (error) {
    assert.fail(`review presentation module is missing: ${error.message}`);
  }
}

test("builds option-ordered, source-located explanation content", async () => {
  const { getExplanationViewModel } = await loadReviewPresentation();
  const question = {
    id: "Q-structured",
    prompt: "測試題",
    options: [
      { id: "B", text: "第二個顯示" },
      { id: "A", text: "第一個資料鍵" },
    ],
    explanationStatus: "full-v2",
    explanationParts: {
      correctReason: "B 符合規定。",
      optionReasons: { A: "A 不符合。", B: "B 符合。" },
      keyPoint: "看清程序。",
      examTip: "逐項排除。",
      sourceRefs: [{ sourceId: "law-current", locator: "第6條第1項" }],
    },
    sourceRefs: [{
      sourceId: "law-current",
      locator: "第6條第1項",
      title: "職業安全衛生法",
      url: "https://law.moj.gov.tw/example",
      grade: "A",
    }],
  };

  const model = getExplanationViewModel(question);

  assert.equal(model.correctReason, "B 符合規定。");
  assert.deepEqual(model.options.map(({ id, reason }) => ({ id, reason })), [
    { id: "B", reason: "B 符合。" },
    { id: "A", reason: "A 不符合。" },
  ]);
  assert.deepEqual(model.sources.map(({ title, locator }) => ({ title, locator })), [
    { title: "職業安全衛生法", locator: "第6條第1項" },
  ]);
  assert.equal(model.keyPoint, "看清程序。");
  assert.equal(model.examTip, "逐項排除。");
});

test("separates the historical answer basis from the current-law change", async () => {
  const { getExplanationViewModel } = await loadReviewPresentation();
  const historicalRef = { sourceId: "law-old", locator: "第3條（2019-05-15有效）" };
  const currentRef = { sourceId: "law-current", locator: "第3條（2020-06-10施行）" };
  const model = getExplanationViewModel({
    id: "Q-conflict",
    options: [{ id: "A", text: "A" }],
    explanationStatus: "full-v2",
    explanationParts: {
      correctReason: "依原題年代，答案 A 成立。",
      optionReasons: { A: "舊法當時如此規定。" },
      keyPoint: "依題目年代判讀。",
      examTip: "先看日期。",
      sourceRefs: [historicalRef, currentRef],
      conflictAdjudication: "reviewed-conflict",
      conflictNote: "2020-06-10 起現行規則已修改。",
      historicalGrading: {
        basisDate: "2019-05-15",
        basisSourceRef: historicalRef,
        currentLawDate: "2020-06-10",
        currentLawSourceRef: currentRef,
      },
    },
    sourceRefs: [
      { ...historicalRef, title: "職安法舊版", url: "https://law.example/old" },
      { ...currentRef, title: "職安法現行版", url: "https://law.example/current" },
    ],
  });

  assert.deepEqual(model.conflict, {
    oldStandard: "依原題年代，答案 A 成立。",
    newLawChange: "2020-06-10 起現行規則已修改。",
    basisDate: "2019-05-15",
    currentLawDate: "2020-06-10",
    basisSource: { ...historicalRef, title: "職安法舊版", url: "https://law.example/old" },
    currentLawSource: { ...currentRef, title: "職安法現行版", url: "https://law.example/current" },
  });
});

test("filters already-graded review items without owning answer state", async () => {
  const { filterReviewItems, getExplanationCompletion } = await loadReviewPresentation();
  const items = [
    { correct: true, question: { id: "plain", explanationStatus: "full-v2" } },
    { correct: true, question: { id: "legacy", explanationStatus: "full", lawReviewStatus: "reviewed-2026" } },
    { correct: false, question: { id: "wrong", explanationStatus: "official-answer-only" } },
    { correct: false, question: { id: "missing" } },
    { correct: true, question: { id: "law", explanationStatus: "full-v2", lawReviewStatus: "reviewed-conflict" } },
  ];

  assert.deepEqual(filterReviewItems(items, "all").map((item) => item.question.id), ["plain", "legacy", "wrong", "missing", "law"]);
  assert.deepEqual(filterReviewItems(items, "wrong").map((item) => item.question.id), ["wrong", "missing"]);
  assert.deepEqual(filterReviewItems(items, "conflict").map((item) => item.question.id), ["legacy", "law"]);
  assert.deepEqual(filterReviewItems(items, "full").map((item) => item.question.id), ["plain", "legacy", "law"]);
  assert.deepEqual(items.map(({ question }) => getExplanationCompletion(question)), [
    { status: "full-v2", complete: true, label: "完整解析", detail: "逐項理由與來源定位完整" },
    { status: "full", complete: true, label: "完整解析", detail: "解析與來源已查核" },
    { status: "official-answer-only", complete: false, label: "官方答案／解析待補", detail: "官方答案／解析待補" },
    { status: "missing", complete: false, label: "解析待補", detail: "解析待補" },
    { status: "full-v2", complete: true, label: "完整解析", detail: "逐項理由與來源定位完整" },
  ]);
});

test("recognizes the complete 2026 current-law mode and real skill status mix", async () => {
  const { countCompleteExplanations, filterReviewItems } = await loadReviewPresentation();
  const lawItems = currentLawQuestions.map((question) => ({ correct: true, question }));
  const skillItems = skillPracticeQuestions.map((question) => ({ correct: true, question }));

  assert.equal(currentLawQuestions.length, 20);
  assert.equal(filterReviewItems(lawItems, "conflict").length, 20);
  assert.equal(filterReviewItems(lawItems, "full").length, 20);
  assert.equal(countCompleteExplanations(currentLawQuestions), 20);

  assert.equal(skillPracticeQuestions.length, 393);
  assert.equal(filterReviewItems(skillItems, "full").length, 390);
  assert.equal(countCompleteExplanations(skillPracticeQuestions), 390);
});
