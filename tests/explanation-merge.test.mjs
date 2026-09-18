import assert from "node:assert/strict";
import test from "node:test";

import {
  academicExplanationSummary,
  applyAcademicExplanations,
} from "../lib/explanations/index.mjs";
import {
  gradeAnswers,
  selectQuestions,
  selectWrongReviewQuestions,
} from "../lib/exam-logic.mjs";

const question = {
  id: "Q1",
  options: [{ id: "A" }, { id: "B" }],
  answer: ["A"],
  explanationStatus: "official-answer-only",
};

const record = {
  questionId: "Q1",
  correctReason: "A符合現行規定。",
  optionReasons: { A: "A為完整要件。", B: "B漏列必要程序。" },
  keyPoint: "辨識完整要件。",
  examTip: "逐項核對。",
  sourceRefs: [{ sourceId: "osha-act", locator: "第6條" }],
};

const registry = {
  "osha-act": {
    title: "職業安全衛生法",
    url: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060001",
    grade: "A",
    version: "2026-08-19",
    checkedAt: "2026-08-19",
    primaryOfficial: true,
    evidenceDates: ["2020-06-10"],
  },
  "osha-act-old": {
    title: "職業安全衛生法（舊版）",
    url: "https://law.moj.gov.tw/LawClass/LawOldVer.aspx?pcode=N0060001",
    grade: "A",
    version: "2019-05-15",
    checkedAt: "2026-08-19",
    primaryOfficial: true,
    evidenceDates: ["2019-05-15"],
  },
};

test("merges a valid record and resolves canonical source metadata", () => {
  const merged = applyAcademicExplanations([question], [record], registry);

  assert.equal(merged[0].explanationStatus, "full-v2");
  assert.equal(merged[0].sourceRefs[0].locator, "第6條");
  assert.equal(merged[0].sourceRefs[0].grade, "A");
  assert.equal(merged[0].sourceRefs[0].title, "職業安全衛生法");
  assert.notEqual(merged[0], question);
});

test("ordinary full-v2 records reject Unicode locator spoofing and grade-B-only evidence", () => {
  const bankOnlyRegistry = {
    ...registry,
    bank: {
      title: "官方題庫答案",
      url: "https://example.test/official-bank.pdf",
      grade: "B",
      version: "A15",
      checkedAt: "2026-04-12",
      primaryOfficial: false,
      evidenceDates: [],
    },
  };
  const unicodeTokens = [
    "t b d",
    "t\u00A0b\u00A0d",
    "t\u2009b\u2009d",
    "t\u200Ab\u200Ad",
    "t\u3000b\u3000d",
    "t\u2028b\u2029d",
    "t\u2009\u200Bb\u00A0d",
    "t b a",
    "t o d o",
    "u n k n o w n",
    "u\u00A0n\u2009k\u200An\u3000o\u2060w\u2009n",
    "n / a",
    "n\u00A0/\u00A0a",
    "n\u2009\u2044\u200Ba",
    "n\u200A\u2215\u2060\u200Aa",
    "n\u3000\u29F5\u200B\u3000a",
    "n\u00A0\u29F8\u2060\u00A0a",
    "t\u200Bbd",
    "tb\u2060d",
    "t\u00ADbd",
    "t\u034Fbd",
    "t\u0301bd",
    "待\u200D確認",
    "未\uFEFF確認",
    "un\u200Cknown",
    "n\u2044a",
    "n\u2215a",
    "n\u29F5a",
    "n\u29F8a",
  ];
  const locators = unicodeTokens.flatMap((token) => [
    `第3條（${token}）`,
    `Article 3 (${token})`,
    `PDF p.6 ${token}`,
    `Section 3.1 ${token}`,
    `§ 1910.134(d)(3)(i)(B) ${token}`,
  ]);

  assert.ok(locators.length >= 140);
  for (const locator of locators) {
    assert.throws(
      () => applyAcademicExplanations([question], [{
        ...record,
        sourceRefs: [{ sourceId: "osha-act", locator }],
      }], bankOnlyRegistry),
      /非占位的精確 locator/,
      JSON.stringify(locator),
    );
  }

  assert.throws(
    () => applyAcademicExplanations([question], [{
      ...record,
      sourceRefs: [{ sourceId: "bank", locator: "PDF p.6" }],
    }], bankOnlyRegistry),
    /grade-A primary official 實質來源/,
  );
});

test("ordinary full-v2 keeps legitimate Chinese legal locators after placeholder normalization", () => {
  for (const locator of [
    "第3條（雇主應採取必要措施）",
    "第3條\u3000第1項第2款",
    "附表一、危險性工作場所審查項目",
  ]) {
    const [merged] = applyAcademicExplanations([question], [{
      ...record,
      sourceRefs: [{ sourceId: "osha-act", locator }],
    }], registry);

    assert.equal(merged.explanationStatus, "full-v2", locator);
    assert.equal(merged.sourceRefs[0].locator, locator);
  }
});

test("ordinary full-v2 does not confuse an official English 'to do' phrase with TODO", () => {
  const locator = "First Aid: do not make a person throw up unless told to do so by Poison Control";
  const [merged] = applyAcademicExplanations([question], [{
    ...record,
    sourceRefs: [{ sourceId: "osha-act", locator }],
  }], registry);

  assert.equal(merged.explanationStatus, "full-v2");
  assert.equal(merged.sourceRefs[0].locator, locator);
});

test("ordinary full-v2 records resolve canonical source IDs after security normalization", () => {
  const [merged] = applyAcademicExplanations([question], [{
    ...record,
    sourceRefs: [{ sourceId: "  ＯＳＨＡ－ＡＣＴ  ", locator: "第6條" }],
  }], registry);

  assert.equal(merged.explanationStatus, "full-v2");
  assert.equal(merged.sourceRefs[0].sourceId, "osha-act");
  assert.equal(merged.sourceRefs[0].title, registry["osha-act"].title);
});

test("throws on duplicate authored question IDs", () => {
  assert.throws(
    () => applyAcademicExplanations([question], [record, record], registry),
    /重複解析題號 Q1/,
  );
});

test("throws instead of marking a record full when its source ID is unregistered", () => {
  const unresolved = {
    ...record,
    sourceRefs: [{ sourceId: "missing-source", locator: "第1條" }],
  };

  assert.throws(
    () => applyAcademicExplanations([question], [unresolved], registry),
    /Q1 未登錄來源 sourceId missing-source/,
  );
});

test("throws when a registered source lacks required canonical metadata", () => {
  const incompleteRegistry = {
    "osha-act": { title: "職業安全衛生法", grade: "A", primaryOfficial: true },
  };

  assert.throws(
    () => applyAcademicExplanations([question], [record], incompleteRegistry),
    /Q1 來源 osha-act 缺少 canonical metadata: url, version, checkedAt/,
  );
});

test("keeps registry metadata canonical when an authored reference tries to replace it", () => {
  const tamperedRecord = {
    ...record,
    sourceRefs: [{
      sourceId: "osha-act",
      locator: "第6條",
      effectiveDate: "2026-07-01",
      title: "偽造來源",
      url: "https://example.test/not-official",
      grade: "C",
      version: "unverified",
      checkedAt: "1900-01-01",
      primaryOfficial: false,
      evidenceDates: ["1900-01-01"],
    }],
  };

  const [merged] = applyAcademicExplanations([question], [tamperedRecord], registry);

  assert.deepEqual(merged.sourceRefs, [{
    sourceId: "osha-act",
    locator: "第6條",
    effectiveDate: "2026-07-01",
    title: "職業安全衛生法",
    url: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060001",
    grade: "A",
    version: "2026-08-19",
    checkedAt: "2026-08-19",
    primaryOfficial: true,
    evidenceDates: ["2020-06-10"],
  }]);
});

test("clones authored explanation parts before exposing them on a merged question", () => {
  const [merged] = applyAcademicExplanations([question], [record], registry);

  merged.explanationParts.optionReasons.A = "變更後的理由";
  merged.explanationParts.sourceRefs[0].locator = "第7條";

  assert.equal(record.optionReasons.A, "A為完整要件。");
  assert.equal(record.sourceRefs[0].locator, "第6條");
});

test("leaves questions without authored records unchanged", () => {
  const merged = applyAcademicExplanations([question], [], registry);

  assert.equal(merged.length, 1);
  assert.equal(merged[0], question);
});

test("applies an authored conflict adjudication instead of trusting keyword screening", () => {
  const pendingQuestion = {
    ...question,
    lawReviewStatus: "pending-2026",
    gradingStatus: "gradable",
    gradable: true,
  };
  const adjudicatedRecord = {
    ...record,
    conflictAdjudication: "reviewed-no-conflict",
    gradingStatus: "gradable",
  };

  const [merged] = applyAcademicExplanations([pendingQuestion], [adjudicatedRecord], registry);

  assert.equal(merged.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(merged.gradingStatus, "gradable");
  assert.equal(merged.gradable, true);
});

test("applies an independently invalid conflict decision as non-gradable", () => {
  const conflictedRecord = {
    ...record,
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "excluded-no-valid-option",
    conflictNote: "2020-06-10 修法後，題幹已不是完整現行定義。",
  };

  const [merged] = applyAcademicExplanations([question], [conflictedRecord], registry);

  assert.equal(merged.lawReviewStatus, "reviewed-conflict");
  assert.equal(merged.gradingStatus, "excluded-no-valid-option");
  assert.equal(merged.gradable, false);
});

test("keeps a law-change conflict gradable when both historical and current rules are source-linked", () => {
  const historicalRef = { sourceId: "osha-act-old", locator: "第3條（2019-05-15有效）" };
  const currentRef = { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" };
  const conflictedRecord = {
    ...record,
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
  };

  const [merged] = applyAcademicExplanations([question], [conflictedRecord], registry);

  assert.equal(merged.lawReviewStatus, "reviewed-conflict");
  assert.equal(merged.gradingStatus, "gradable");
  assert.equal(merged.gradable, true);
  assert.deepEqual(merged.explanationParts.historicalGrading, conflictedRecord.historicalGrading);
});

test("merge rejects reviewer counterexamples before exposing a historical grade", () => {
  const deletedQuestion = { ...question, sourceStatus: "deleted" };
  const placeholder = { sourceId: "bank", locator: "x" };
  const counterexampleRegistry = {
    ...registry,
    bank: {
      title: "官方題庫快照",
      url: "https://example.test/bank.pdf",
      grade: "B",
      version: "A15",
      checkedAt: "2026-04-12",
      primaryOfficial: false,
      evidenceDates: ["2020-06-10"],
    },
  };
  const counterexample = {
    ...record,
    sourceRefs: [placeholder],
    conflictAdjudication: "reviewed-conflict",
    gradingStatus: "gradable",
    conflictNote: "2020-06-10 修法後規則不同。",
    historicalGrading: {
      basisDate: "2020-06-10",
      basisSourceRef: placeholder,
      currentLawDate: "2020-06-10",
      currentLawSourceRef: placeholder,
    },
  };

  assert.throws(
    () => applyAcademicExplanations([deletedQuestion], [counterexample], counterexampleRegistry),
    /deleted 題目不得標記為 gradable.*currentLawDate 必須晚於 basisDate.*不同的 canonical sourceId.*非占位的精確 locator.*grade-A primary official/s,
  );
});

test("same-source and 107-matrix placeholder attacks never reach exam consumers", () => {
  const attackQuestion = {
    ...question,
    type: "single",
    points: 1,
    sourceAnswer: ["A"],
    subjectCode: "22200",
    stage: "must-pass",
    exam: "academic",
    status: "verified",
    lawReviewStatus: "pending-2026",
    gradingStatus: "gradable",
    gradable: true,
  };
  const attackRegistry = {
    ...registry,
    "osha-act": {
      ...registry["osha-act"],
      evidenceDates: ["2019-05-15", "2020-06-10"],
    },
  };
  const semanticBasis = { sourceId: "osha-act", locator: "第3條", title: "偽造舊版", grade: "B" };
  const semanticCurrent = { sourceId: "osha-act", locator: "第3條", title: "偽造現行版", grade: "C" };
  const placeholderBasis = { sourceId: "osha-act-old", locator: "第（Ｘ）條" };
  const placeholderCurrent = { sourceId: "osha-act", locator: "第3條（2020-06-10施行）" };
  const parenthesizedOrdinal = { sourceId: "osha-act", locator: "第（3）條" };
  const uncertaintyTokens = [
    "x", "X", "○", "〇", "?", "？", "TBD", "ＴＢＡ", "todo", "待補",
    "待確認", "未確認", "unknown", "n-a", "n/a", "NA", "Ｎ／Ａ",
  ];
  const uncertaintyTemplates = [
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
  const uncertaintyLocators = uncertaintyTokens.flatMap(
    (token) => uncertaintyTemplates.map((template) => template(token)),
  );
  assert.ok(uncertaintyLocators.length >= 107);
  const unicodeBoundaryTokens = [
    "t\u200Bbd", "tb\u2060d", "t\u00ADbd", "t\u034Fbd", "待\u200B確認",
    "未\u2060確認", "un\u200Bknown", "n\u2044a", "n\u2215a", "n\u200Ba",
    "t\u200Cbd", "tb\u200Dd", "t\uFEFFbd", "t\u0301bd", "n\\a", "n\u29F5a", "n\u29F8a",
  ];
  const unicodeBoundaryTemplates = [
    (token) => `第3條（${token}）`,
    (token) => `Article 3 (${token})`,
    (token) => `page 3 ${token}`,
    (token) => `Section 3（${token}）`,
    (token) => `§3${token}`,
  ];
  const unicodeBoundaryLocators = unicodeBoundaryTokens.flatMap(
    (token) => unicodeBoundaryTemplates.map((template) => template(token)),
  );
  const attacks = [
    {
      refs: [semanticBasis, semanticCurrent],
      basisDate: "2019-05-15",
      basisSourceRef: semanticBasis,
      currentLawDate: "2020-06-10",
      currentLawSourceRef: semanticCurrent,
    },
    {
      refs: [placeholderBasis, placeholderCurrent],
      basisDate: "2019-05-15",
      basisSourceRef: placeholderBasis,
      currentLawDate: "2020-06-10",
      currentLawSourceRef: placeholderCurrent,
    },
    {
      refs: [{ sourceId: "osha-act", locator: "第3條" }, parenthesizedOrdinal],
      basisDate: "2019-05-15",
      basisSourceRef: { sourceId: "osha-act", locator: "第3條" },
      currentLawDate: "2020-06-10",
      currentLawSourceRef: parenthesizedOrdinal,
    },
    ...[
      ["第3條", "第03條"],
      ["第3條", "第三條"],
      ["第3條第2項", "第三條第二項"],
      ["Article 3", "Article No. 3"],
      ["Article 3", "Article 03"],
      ["Section 3", "§ 3"],
      ["§3", "Section 3"],
      ["page 45", "PDF p.45"],
    ].map(([basisLocator, currentLocator]) => {
      const basisSourceRef = { sourceId: "osha-act", locator: basisLocator };
      const currentLawSourceRef = { sourceId: "osha-act", locator: currentLocator };
      return {
        refs: [basisSourceRef, currentLawSourceRef],
        basisDate: "2019-05-15",
        basisSourceRef,
        currentLawDate: "2020-06-10",
        currentLawSourceRef,
      };
    }),
    ...uncertaintyLocators.map((locator) => {
      const basisSourceRef = { sourceId: "osha-act-old", locator };
      return {
        refs: [basisSourceRef, placeholderCurrent],
        basisDate: "2019-05-15",
        basisSourceRef,
        currentLawDate: "2020-06-10",
        currentLawSourceRef: placeholderCurrent,
      };
    }),
    ...unicodeBoundaryLocators.map((locator) => {
      const basisSourceRef = { sourceId: "osha-act-old", locator };
      return {
        refs: [basisSourceRef, placeholderCurrent],
        basisDate: "2019-05-15",
        basisSourceRef,
        currentLawDate: "2020-06-10",
        currentLawSourceRef: placeholderCurrent,
      };
    }),
  ];

  for (const attack of attacks) {
    const candidatePool = [];
    const attackRecord = {
      ...record,
      sourceRefs: attack.refs,
      conflictAdjudication: "reviewed-conflict",
      gradingStatus: "gradable",
      conflictNote: "2020-06-10 修法後規則不同。",
      historicalGrading: {
        basisDate: attack.basisDate,
        basisSourceRef: attack.basisSourceRef,
        currentLawDate: attack.currentLawDate,
        currentLawSourceRef: attack.currentLawSourceRef,
      },
    };

    assert.throws(
      () => candidatePool.push(...applyAcademicExplanations([attackQuestion], [attackRecord], attackRegistry)),
      /歷史與現行來源必須使用不同的 canonical sourceId|必須提供非占位的精確 locator/,
    );
    assert.deepEqual(selectQuestions(candidatePool, { stage: "must-pass", exam: "academic" }), []);
    assert.deepEqual(selectWrongReviewQuestions(candidatePool, [attackQuestion.id]), []);
    assert.deepEqual(
      gradeAnswers(candidatePool, { [attackQuestion.id]: ["A"] }),
      { earned: 0, total: 0, percentage: 0, correct: 0, incorrect: 0 },
    );
  }
});

test("summarizes full-v2 and official-answer-only records for later coverage reporting", () => {
  const summary = academicExplanationSummary([
    { id: "Q1", explanationStatus: "full-v2" },
    { id: "Q2", explanationStatus: "official-answer-only" },
    { id: "Q3", explanationStatus: "pending-review" },
  ]);

  assert.deepEqual(summary, {
    total: 3,
    fullV2: 1,
    officialAnswerOnly: 1,
    incomplete: 2,
  });
});
