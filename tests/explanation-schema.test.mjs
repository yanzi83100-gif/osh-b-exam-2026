import assert from "node:assert/strict";
import test from "node:test";

import {
  normalizeExplanationRecord,
  validateFullExplanation,
} from "../lib/explanations/schema.mjs";

const question = {
  id: "Q1",
  options: [{ id: "A" }, { id: "B" }],
  answer: ["A"],
};

const completeRecord = {
  questionId: "Q1",
  correctReason: "A符合現行規定。",
  optionReasons: { A: "A為完整要件。", B: "B漏列必要程序。" },
  keyPoint: "辨識完整要件。",
  examTip: "逐項核對。",
  sourceRefs: [{ sourceId: "osha-act", locator: "第6條" }],
};

const historicalRegistry = {
  "osha-act-old": {
    title: "職業安全衛生法（舊版）",
    url: "https://law.moj.gov.tw/old",
    grade: "A",
    version: "2019-05-15",
    checkedAt: "2026-08-21",
    primaryOfficial: true,
    evidenceDates: ["2019-05-15"],
  },
  "osha-act": {
    title: "職業安全衛生法",
    url: "https://law.moj.gov.tw/current",
    grade: "A",
    version: "2020-06-10",
    checkedAt: "2026-08-21",
    primaryOfficial: true,
    evidenceDates: ["2020-06-10"],
  },
};

test("rejects a record missing one option reason", () => {
  const result = validateFullExplanation(question, {
    ...completeRecord,
    optionReasons: { A: "A為完整要件。" },
  }, historicalRegistry);

  assert.deepEqual(result.errors, ["Q1 缺少選項 B 的理由"]);
});

test("accepts a complete per-option record", () => {
  const result = validateFullExplanation(question, completeRecord, historicalRegistry);

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("reports each required field and malformed source reference", () => {
  const result = validateFullExplanation(question, {
    questionId: "OTHER",
    correctReason: " ",
    optionReasons: { A: "", B: " " },
    keyPoint: "\t",
    examTip: "\n",
    sourceRefs: [{ sourceId: "", locator: "第6條" }, { sourceId: "osha-act", locator: " " }],
  }, historicalRegistry);

  assert.deepEqual(result.errors, [
    "Q1 題號不一致",
    "Q1 缺少正解理由",
    "Q1 缺少選項 A 的理由",
    "Q1 缺少選項 B 的理由",
    "Q1 缺少核心考點",
    "Q1 缺少應考提示",
    "Q1 來源缺少 sourceId 或 locator",
    "Q1 來源缺少 sourceId 或 locator",
    "Q1 至少需要一筆非題庫的 grade-A primary official 實質來源",
  ]);
});

test("treats non-string authored values as missing instead of throwing", () => {
  const result = validateFullExplanation(question, {
    ...completeRecord,
    optionReasons: { A: 1, B: "B漏列必要程序。" },
    sourceRefs: [{ sourceId: 1, locator: 6 }],
  }, historicalRegistry);

  assert.deepEqual(result.errors, [
    "Q1 缺少選項 A 的理由",
    "Q1 來源缺少 sourceId 或 locator",
    "Q1 至少需要一筆非題庫的 grade-A primary official 實質來源",
  ]);
});

test("normalizes a structured record without discarding optional academic metadata", () => {
  const normalized = normalizeExplanationRecord({
    ...completeRecord,
    conflictNote: "舊教材為修法前版本。",
    sourceRefs: [{
      sourceId: "osha-act",
      title: "職業安全衛生法",
      url: "https://law.moj.gov.tw/",
      locator: "第6條",
      version: "2026-01-01",
      effectiveDate: "2026-07-01",
      checkedAt: "2026-08-19",
      grade: "A",
    }],
  });

  assert.deepEqual(normalized, {
    questionId: "Q1",
    correctReason: "A符合現行規定。",
    optionReasons: { A: "A為完整要件。", B: "B漏列必要程序。" },
    keyPoint: "辨識完整要件。",
    examTip: "逐項核對。",
    conflictNote: "舊教材為修法前版本。",
    sourceRefs: [{
      sourceId: "osha-act",
      title: "職業安全衛生法",
      url: "https://law.moj.gov.tw/",
      locator: "第6條",
      version: "2026-01-01",
      effectiveDate: "2026-07-01",
      checkedAt: "2026-08-19",
      grade: "A",
    }],
  });
});

test("normalizes absent collections to empty collections", () => {
  const normalized = normalizeExplanationRecord({ questionId: "Q2" });

  assert.deepEqual(normalized, {
    questionId: "Q2",
    correctReason: "",
    optionReasons: {},
    keyPoint: "",
    examTip: "",
    sourceRefs: [],
  });
});

test("preserves strict historical grading metadata for a gradable law-change conflict", () => {
  const normalized = normalizeExplanationRecord({
    ...completeRecord,
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後，題幹已不是完整現行定義。",
    sourceRefs: [
      { sourceId: "osha-act-old", locator: "第3條（2019-05-15有效）" },
      { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" },
    ],
    historicalGrading: {
      basisDate: "2019-05-15",
      basisSourceRef: { sourceId: "osha-act-old", locator: "第3條（2019-05-15有效）" },
      currentLawDate: "2020-06-10",
      currentLawSourceRef: { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" },
    },
  });

  assert.equal(normalized.conflictAdjudication, "reviewed-conflict");
  assert.equal(normalized.gradingStatus, "gradable");
  assert.deepEqual(normalized.historicalGrading, {
    basisDate: "2019-05-15",
    basisSourceRef: { sourceId: "osha-act-old", locator: "第3條（2019-05-15有效）" },
    currentLawDate: "2020-06-10",
    currentLawSourceRef: { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" },
  });
});

test("rejects unknown conflict decisions and grading states", () => {
  const result = validateFullExplanation(question, {
    ...completeRecord,
    conflictAdjudication: "looks-fine",
    gradingStatus: "maybe",
  }, historicalRegistry);

  assert.deepEqual(result.errors, [
    "Q1 conflictAdjudication 無效: looks-fine",
    "Q1 gradingStatus 無效: maybe",
  ]);
});

test("requires a dated note and a grading decision for a true conflict", () => {
  const missingDecision = validateFullExplanation(question, {
    ...completeRecord,
    conflictAdjudication: "reviewed-conflict",
    conflictNote: "舊教材已過時。",
  }, historicalRegistry);

  assert.deepEqual(missingDecision.errors, [
    "Q1 reviewed-conflict 必須提供含 YYYY-MM-DD 日期的 conflictNote",
    "Q1 reviewed-conflict 必須指定 gradable 或 excluded-* gradingStatus",
  ]);
});

test("rejects the retired stale-law exclusion", () => {
  const result = validateFullExplanation(question, {
    ...completeRecord,
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "excluded-stale-law",
    conflictNote: "2020-06-10 修法後規則不同。",
  }, historicalRegistry);

  assert.deepEqual(result.errors, ["Q1 gradingStatus 無效: excluded-stale-law"]);
});

test("requires complete dated and source-linked metadata before a historical conflict may remain gradable", () => {
  const sourceRefs = [
    { sourceId: "osha-act-old", locator: "第3條（2019-05-15有效）" },
    { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" },
  ];
  const result = validateFullExplanation(question, {
    ...completeRecord,
    sourceRefs,
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後規則不同；本題依原出題時規則評分。",
    historicalGrading: {
      basisDate: "2019/05/15",
      basisSourceRef: sourceRefs[0],
      currentLawDate: "2020-06-10",
      currentLawSourceRef: { sourceId: "osha-act", locator: "未列入 authored sourceRefs" },
    },
  }, historicalRegistry);

  assert.deepEqual(result.errors, [
    "Q1 historicalGrading.basisDate 必須為 YYYY-MM-DD",
    "Q1 historicalGrading.currentLawSourceRef 必須精確對應 sourceRefs",
  ]);
});

test("rejects impossible or reverse-chronology historical grading dates", () => {
  const historicalRef = { sourceId: "osha-act-old", locator: "第3條（2019-05-15有效）" };
  const currentRef = { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" };
  const impossible = validateFullExplanation(question, {
    ...completeRecord,
    sourceRefs: [historicalRef, currentRef],
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後規則不同；本題依原出題時規則評分。",
    historicalGrading: {
      basisDate: "2019-02-29",
      basisSourceRef: historicalRef,
      currentLawDate: "2020-06-10",
      currentLawSourceRef: currentRef,
    },
  }, historicalRegistry);
  const reversed = validateFullExplanation(question, {
    ...completeRecord,
    sourceRefs: [historicalRef, currentRef],
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後規則不同；本題依原出題時規則評分。",
    historicalGrading: {
      basisDate: "2021-01-01",
      basisSourceRef: historicalRef,
      currentLawDate: "2020-06-10",
      currentLawSourceRef: currentRef,
    },
  }, {
    ...historicalRegistry,
    "osha-act-old": { ...historicalRegistry["osha-act-old"], evidenceDates: ["2021-01-01"] },
  });

  assert.deepEqual(impossible.errors, [
    "Q1 historicalGrading.basisDate 必須為有效的 YYYY-MM-DD 日期",
  ]);
  assert.deepEqual(reversed.errors, [
    "Q1 historicalGrading.currentLawDate 必須晚於 basisDate",
  ]);
});

test("accepts a historically gradable conflict with contemporaneous and current-law evidence", () => {
  const historicalRef = { sourceId: "osha-act-old", locator: "第3條（2019-05-15有效）" };
  const currentRef = { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" };
  const result = validateFullExplanation(question, {
    ...completeRecord,
    sourceRefs: [historicalRef, currentRef],
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後規則不同；本題依原出題時規則評分。",
    historicalGrading: {
      basisDate: "2019-05-15",
      basisSourceRef: historicalRef,
      currentLawDate: "2020-06-10",
      currentLawSourceRef: currentRef,
    },
  }, historicalRegistry);

  assert.equal(result.valid, true, result.errors.join("\n"));
});

test("rejects identical historical/current evidence, equal dates, grade-B evidence, and placeholder locators", () => {
  const sameRef = { sourceId: "osha-act-old", locator: "第3條（歷史定義）" };
  const base = {
    ...completeRecord,
    sourceRefs: [sameRef],
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後規則不同；本題依原題法規評分。",
    historicalGrading: {
      basisDate: "2019-05-15",
      basisSourceRef: sameRef,
      currentLawDate: "2019-05-15",
      currentLawSourceRef: sameRef,
    },
  };
  const duplicate = validateFullExplanation(question, base, historicalRegistry);
  assert.match(duplicate.errors.join("\n"), /currentLawDate 必須晚於 basisDate/);
  assert.match(duplicate.errors.join("\n"), /歷史與現行來源必須使用不同的 canonical sourceId/);

  const gradeBRegistry = {
    ...historicalRegistry,
    "osha-act-old": { ...historicalRegistry["osha-act-old"], grade: "B" },
  };
  const gradeB = validateFullExplanation(question, {
    ...base,
    sourceRefs: [sameRef, { sourceId: "osha-act", locator: "第3條（現行定義）" }],
    historicalGrading: {
      ...base.historicalGrading,
      currentLawDate: "2020-06-10",
      currentLawSourceRef: { sourceId: "osha-act", locator: "第3條（現行定義）" },
    },
  }, gradeBRegistry);
  assert.match(gradeB.errors.join("\n"), /basisSourceRef 必須解析為 grade-A primary official 來源/);

  const placeholder = { sourceId: "osha-act-old", locator: "x" };
  const imprecise = validateFullExplanation(question, {
    ...base,
    sourceRefs: [placeholder, { sourceId: "osha-act", locator: "第3條（現行定義）" }],
    historicalGrading: {
      ...base.historicalGrading,
      basisSourceRef: placeholder,
      currentLawDate: "2020-06-10",
      currentLawSourceRef: { sourceId: "osha-act", locator: "第3條（現行定義）" },
    },
  }, historicalRegistry);
  assert.match(imprecise.errors.join("\n"), /basisSourceRef 必須提供非占位的精確 locator/);
});

test("rejects the same canonical historical evidence despite authored metadata or locator decoration", () => {
  const registry = {
    ...historicalRegistry,
    "osha-act": {
      ...historicalRegistry["osha-act"],
      evidenceDates: ["2019-05-15", "2020-06-10"],
    },
  };
  const attacks = [
    [
      { sourceId: "osha-act", locator: "第3條", grade: "B", title: "偽造舊版" },
      { sourceId: "osha-act", locator: "第3條", grade: "C", title: "偽造現行版" },
    ],
    [
      { sourceId: "osha-act", locator: "第３條" },
      { sourceId: "osha-act", locator: "第 3 條。" },
    ],
    [
      { sourceId: "osha-act", locator: "第3條第2項" },
      { sourceId: "osha-act", locator: "第（３）條第［2］項" },
    ],
    [{ sourceId: "osha-act", locator: "第3條" }, { sourceId: "osha-act", locator: "第03條" }],
    [{ sourceId: "osha-act", locator: "第3條" }, { sourceId: "osha-act", locator: "第三條" }],
    [{ sourceId: "osha-act", locator: "Article 3" }, { sourceId: "osha-act", locator: "Article No. 3" }],
    [{ sourceId: "osha-act", locator: "Section 3" }, { sourceId: "osha-act", locator: "§ 3" }],
    [{ sourceId: "osha-act", locator: "page 45" }, { sourceId: "osha-act", locator: "PDF p.45" }],
  ];

  for (const [basisSourceRef, currentLawSourceRef] of attacks) {
    const result = validateFullExplanation(question, {
      ...completeRecord,
      sourceRefs: [basisSourceRef, currentLawSourceRef],
      conflictAdjudication: "reviewed-conflict",
      gradingStatus: "gradable",
      conflictNote: "2020-06-10 修法後規則不同。",
      historicalGrading: {
        basisDate: "2019-05-15",
        basisSourceRef,
        currentLawDate: "2020-06-10",
        currentLawSourceRef,
      },
    }, registry);

    assert.match(result.errors.join("\n"), /歷史與現行來源必須使用不同的 canonical sourceId/);
  }
});

test("rejects the 107-form placeholder and uncertainty matrix anywhere in locators", () => {
  const tokens = [
    "x", "X", "○", "〇", "?", "？", "TBD", "ＴＢＡ", "todo", "待補",
    "待確認", "未確認", "unknown", "n-a", "n/a", "NA", "Ｎ／Ａ",
  ];
  const templates = [
    (token) => `第${token}條`,
    (token) => `第3${token}條`,
    (token) => `第3條${token}`,
    (token) => `第3條（${token}）`,
    (token) => `${token}第3條`,
    (token) => `Article ${token}`,
    (token) => `Article 3${token}`,
    (token) => `Article 3 (${token})`,
    (token) => `${token} Article 3`,
    (token) => `page ${token}`,
    (token) => `page 3${token}`,
    (token) => `${token} page 3`,
    (token) => `Section ${token}`,
    (token) => `Section 3${token}`,
    (token) => `${token} Section 3`,
    (token) => `§${token}`,
    (token) => `§3${token}`,
    (token) => `${token} §3`,
  ];
  const placeholders = tokens.flatMap((token) => templates.map((template) => template(token)));

  assert.ok(placeholders.length >= 107);

  for (const locator of placeholders) {
    const basisSourceRef = { sourceId: "osha-act-old", locator };
    const currentLawSourceRef = { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" };
    const result = validateFullExplanation(question, {
      ...completeRecord,
      sourceRefs: [basisSourceRef, currentLawSourceRef],
      conflictAdjudication: "reviewed-conflict",
      gradingStatus: "gradable",
      conflictNote: "2020-06-10 修法後規則不同。",
      historicalGrading: {
        basisDate: "2019-05-15",
        basisSourceRef,
        currentLawDate: "2020-06-10",
        currentLawSourceRef,
      },
    }, historicalRegistry);

    assert.match(
      result.errors.join("\n"),
      /basisSourceRef 必須提供非占位的精確 locator/,
      locator,
    );
  }
});

test("rejects the reviewer 50-case Unicode boundary matrix and extended invisible variants", () => {
  const reviewerTokens = [
    "t\u200Bbd",
    "tb\u2060d",
    "t\u00ADbd",
    "t\u034Fbd",
    "待\u200B確認",
    "未\u2060確認",
    "un\u200Bknown",
    "n\u2044a",
    "n\u2215a",
    "n\u200Ba",
  ];
  const families = [
    (token) => `第3條（${token}）`,
    (token) => `Article 3 (${token})`,
    (token) => `page 3 ${token}`,
    (token) => `Section 3（${token}）`,
    (token) => `§3${token}`,
  ];
  const reviewerMatrix = reviewerTokens.flatMap(
    (token) => families.map((family) => family(token)),
  );
  assert.equal(reviewerMatrix.length, 50);

  const extendedTokens = [
    "t\u200Cbd",
    "tb\u200Dd",
    "t\uFEFFbd",
    "t\u0301bd",
    "待\u200D確認",
    "未\uFEFF確認",
    "un\u200Cknown",
    "n\\a",
    "n\u29F5a",
    "n\u29F8a",
  ];

  for (const locator of [
    ...reviewerMatrix,
    ...extendedTokens.flatMap((token) => families.map((family) => family(token))),
  ]) {
    const basisSourceRef = { sourceId: "osha-act-old", locator };
    const currentLawSourceRef = { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" };
    const result = validateFullExplanation(question, {
      ...completeRecord,
      sourceRefs: [basisSourceRef, currentLawSourceRef],
      conflictAdjudication: "reviewed-conflict",
      gradingStatus: "gradable",
      conflictNote: "2020-06-10 修法後規則不同。",
      historicalGrading: {
        basisDate: "2019-05-15",
        basisSourceRef,
        currentLawDate: "2020-06-10",
        currentLawSourceRef,
      },
    }, historicalRegistry);

    assert.match(
      result.errors.join("\n"),
      /basisSourceRef 必須提供非占位的精確 locator/,
      JSON.stringify(locator),
    );
  }
});

test("accepts legitimate exact article, section, paragraph, and page locators", () => {
  for (const locator of ["第3條第2項第1款", "第３條第２項：雇主應採取必要措施", "第45頁", "Article 3(a)", "Section III, Chapter 5", "Section 3.1", "page 45", "PDF p.6", "§3", "§ 1910.134(d)(3)(i)(B)"]) {
    const basisSourceRef = { sourceId: "osha-act-old", locator };
    const currentLawSourceRef = { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" };
    const result = validateFullExplanation(question, {
      ...completeRecord,
      sourceRefs: [basisSourceRef, currentLawSourceRef],
      conflictAdjudication: "reviewed-conflict",
      gradingStatus: "gradable",
      conflictNote: "2020-06-10 修法後規則不同。",
      historicalGrading: {
        basisDate: "2019-05-15",
        basisSourceRef,
        currentLawDate: "2020-06-10",
        currentLawSourceRef,
      },
    }, historicalRegistry);

    assert.equal(result.valid, true, `${locator}: ${result.errors.join("\n")}`);
  }
});

test("rejects one canonical sourceId even when its locators identify different nested provisions", () => {
  const registry = {
    ...historicalRegistry,
    "osha-act": {
      ...historicalRegistry["osha-act"],
      evidenceDates: ["2019-05-15", "2020-06-10"],
    },
  };
  const basisSourceRef = { sourceId: "osha-act", locator: "第3條" };
  const currentLawSourceRef = { sourceId: "osha-act", locator: "第3條第2項第1款" };
  const result = validateFullExplanation(question, {
    ...completeRecord,
    sourceRefs: [basisSourceRef, currentLawSourceRef],
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後規則不同。",
    historicalGrading: {
      basisDate: "2019-05-15",
      basisSourceRef,
      currentLawDate: "2020-06-10",
      currentLawSourceRef,
    },
  }, registry);

  assert.match(result.errors.join("\n"), /歷史與現行來源必須使用不同的 canonical sourceId/);
});

test("normalizes canonical sourceId case, width, and surrounding whitespace before distinctness checks", () => {
  const basisSourceRef = { sourceId: " OSHA-ACT ", locator: "第3條" };
  const currentLawSourceRef = { sourceId: "ｏｓｈａ－ａｃｔ", locator: "第4條" };
  const result = validateFullExplanation(question, {
    ...completeRecord,
    sourceRefs: [basisSourceRef, currentLawSourceRef],
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後規則不同。",
    historicalGrading: {
      basisDate: "2019-05-15",
      basisSourceRef,
      currentLawDate: "2020-06-10",
      currentLawSourceRef,
    },
  }, historicalRegistry);

  assert.match(result.errors.join("\n"), /歷史與現行來源必須使用不同的 canonical sourceId/);
});

test("rejects deleted-source questions marked gradable under either review decision", () => {
  for (const conflictAdjudication of ["reviewed-conflict", "reviewed-no-conflict"]) {
    const record = {
      ...completeRecord,
      conflictAdjudication,
      gradingStatus: "gradable",
    };
    if (conflictAdjudication === "reviewed-conflict") {
      const oldRef = { sourceId: "osha-act-old", locator: "第3條（歷史定義）" };
      const currentRef = { sourceId: "osha-act", locator: "第3條（現行定義）" };
      Object.assign(record, {
        conflictNote: "2020-06-10 修法後規則不同。",
        sourceRefs: [oldRef, currentRef],
        historicalGrading: {
          basisDate: "2019-05-15",
          basisSourceRef: oldRef,
          currentLawDate: "2020-06-10",
          currentLawSourceRef: currentRef,
        },
      });
    }

    const result = validateFullExplanation(
      { ...question, sourceStatus: "deleted" },
      record,
      historicalRegistry,
    );
    assert.match(result.errors.join("\n"), /deleted 題目不得標記為 gradable/);
  }
});

test("accepts an explicitly reviewed keyword false positive", () => {
  const result = validateFullExplanation(question, {
    ...completeRecord,
    conflictAdjudication: "reviewed-no-conflict",
    gradingStatus: "gradable",
  }, historicalRegistry);

  assert.equal(result.valid, true);
});

test("accepts no answer conflict while preserving a deleted-source exclusion", () => {
  const result = validateFullExplanation({ ...question, sourceStatus: "deleted" }, {
    ...completeRecord,
    conflictAdjudication: "reviewed-no-conflict",
    gradingStatus: "excluded-source-deleted",
    conflictNote: "2026-08-19 查核後答案仍正確，但官方題庫已標示刪題。",
  }, historicalRegistry);

  assert.equal(result.valid, true, result.errors.join("\n"));
});

test("rejects a deleted-source exclusion for an active-source question", () => {
  const result = validateFullExplanation({ ...question, sourceStatus: "active" }, {
    ...completeRecord,
    conflictAdjudication: "reviewed-no-conflict",
    gradingStatus: "excluded-source-deleted",
    conflictNote: "2026-08-19 查核後答案仍正確。",
  }, historicalRegistry);

  assert.deepEqual(result.errors, [
    "Q1 excluded-source-deleted 僅適用於 sourceStatus 為 deleted 的題目",
  ]);
});
