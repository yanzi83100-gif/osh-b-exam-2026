# Academic Full Explanations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade all 1,328 official academic questions from official-answer-only records to source-backed, per-option `full-v2` explanations.

**Architecture:** Keep the immutable official question snapshots unchanged. Store explanation records in subject/chapter JSON files, validate them independently, and merge them into transformed questions through one loader. The online and offline renderers consume the same merged question objects and completion summary.

**Tech Stack:** Node.js 24 ESM, Vinext/React 19, JSON import attributes, Node test runner, ChatGPT Sites.

**Spec:** `docs/superpowers/specs/2026-08-19-full-explanations-and-skill-expansion-design.md`

## Global Constraints

- A question is complete only when it has a correct-answer reason, a reason for every option, an exam tip, and at least one traceable source with a locator.
- The official PDF answer alone cannot promote a question to `full-v2`.
- Questions affected by amendments must include separate contemporaneous-basis and current-law dates, sources, and conflict guidance. Grade a historical official question by the unique official answer applicable to its original exam/source; do not exclude solely because the law later changed.
- A `reviewed-conflict` record may remain `gradable` only with registry-aware validated `historicalGrading` metadata: the historical date is strictly earlier than the current-law date; both pinpoint references use different canonical source IDs after NFKC/case/trim normalization and match authored `sourceRefs`; both resolve to canonical grade-A primary official sources; and each date is pinned in that source's canonical evidence metadata. Rewriting locators or authored metadata cannot make one source ID serve as two temporal authorities; genuine versions on one official page require separately registered, accurately dated version source IDs. Locator validation rejects uncertainty markers anywhere—including embedded or decorated `x`, `○`, `〇`, `?`, `TBD`, `TBA`, `TODO`, `待補`, `待確認`, `未確認`, `unknown`, `n-a`, `n/a`, and `NA`—after NFKC/decomposition, removal of Unicode default-ignorable/format/combining-mark characters, slash/backslash-lookalike mapping, and case/punctuation/whitespace normalization. Exact numeric article, paragraph, item, page, section, §, and legitimate Unicode Chinese legal locators remain accepted. Multiple-valid, deleted, or independently unsupported official answers remain non-gradable; a deleted source can never be exposed as gradable, and `excluded-stale-law` is retired.
- The five official source snapshots remain read-only.
- Online and offline versions must use the same merged explanation records.
- Do not claim 1,328/1,328 until the full validator passes with zero gaps.

## File Map

- Create `lib/explanations/schema.mjs`: normalize and validate `full-v2` records.
- Create `lib/explanations/index.mjs`: load records, detect duplicate IDs, and merge them into official questions.
- Create `lib/explanations/source-registry.mjs`: canonical official-source metadata keyed by stable source IDs.
- Create `data/explanations/*.json`: authored records split by chapter/subject.
- Create `scripts/report-explanation-gaps.mjs`: deterministic coverage and conflict report.
- Modify `lib/questions.mjs`: apply explanations and derive completion counters.
- Modify `app/ExamApp.tsx`: render structured explanations and completion filters.
- Modify `app/globals.css`: responsive structured-review layout.
- Modify `scripts/build-offline.mjs`: render the same structured data offline.
- Create/modify tests under `tests/`: schema, coverage, merge, UI, and offline parity.

---

### Task 1: Explanation Schema and Validator

**Files:**
- Create: `lib/explanations/schema.mjs`
- Create: `tests/explanation-schema.test.mjs`

**Interfaces:**
- Consumes: a transformed question and an authored explanation record.
- Produces: `validateFullExplanation(question, record, sourceRegistry) -> { valid: boolean, errors: string[] }` and `normalizeExplanationRecord(record) -> FullExplanationRecord`.

- [ ] **Step 1: Write failing schema tests**

```js
test("rejects a record missing one option reason", () => {
  const result = validateFullExplanation(
    { id: "Q1", options: [{ id: "A" }, { id: "B" }], answer: ["A"] },
    {
      questionId: "Q1",
      correctReason: "A符合現行規定。",
      optionReasons: { A: "A為完整要件。" },
      keyPoint: "辨識完整要件。",
      examTip: "逐項核對。",
      sourceRefs: [{ sourceId: "osha-act", locator: "第6條" }],
    },
  );
  assert.deepEqual(result.errors, ["Q1 缺少選項 B 的理由"]);
});

test("accepts a complete per-option record", () => {
  const result = validateFullExplanation(
    { id: "Q1", options: [{ id: "A" }, { id: "B" }], answer: ["A"] },
    {
      questionId: "Q1",
      correctReason: "A符合現行規定。",
      optionReasons: { A: "A為完整要件。", B: "B漏列必要程序。" },
      keyPoint: "辨識完整要件。",
      examTip: "逐項核對。",
      sourceRefs: [{ sourceId: "osha-act", locator: "第6條" }],
    },
  );
  assert.equal(result.valid, true);
});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test tests/explanation-schema.test.mjs`

Expected: FAIL because `lib/explanations/schema.mjs` does not exist.

- [ ] **Step 3: Implement strict validation**

```js
export function validateFullExplanation(question, record, sourceRegistry) {
  const errors = [];
  if (record?.questionId !== question.id) errors.push(`${question.id} 題號不一致`);
  if (!record?.correctReason?.trim()) errors.push(`${question.id} 缺少正解理由`);
  for (const option of question.options ?? []) {
    if (!record?.optionReasons?.[option.id]?.trim()) errors.push(`${question.id} 缺少選項 ${option.id} 的理由`);
  }
  if (!record?.keyPoint?.trim()) errors.push(`${question.id} 缺少核心考點`);
  if (!record?.examTip?.trim()) errors.push(`${question.id} 缺少應考提示`);
  if (!record?.sourceRefs?.length) errors.push(`${question.id} 缺少來源`);
  for (const source of record?.sourceRefs ?? []) {
    if (!source.sourceId?.trim() || !source.locator?.trim()) errors.push(`${question.id} 來源缺少 sourceId 或 locator`);
  }
  return { valid: errors.length === 0, errors };
}
```

- [ ] **Step 4: Run tests and verify GREEN**

Run: `node --test tests/explanation-schema.test.mjs`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/explanations/schema.mjs tests/explanation-schema.test.mjs
git commit -m "feat: validate structured academic explanations"
```

### Task 2: Canonical Source Registry and Merge Layer

**Files:**
- Create: `lib/explanations/source-registry.mjs`
- Create: `lib/explanations/index.mjs`
- Create: `tests/explanation-merge.test.mjs`
- Create: `data/explanations/22200-wi01.json`
- Create: `data/explanations/22200-wi02.json`
- Create: `data/explanations/22200-wi03.json`
- Create: `data/explanations/90006.json`
- Create: `data/explanations/90007.json`
- Create: `data/explanations/90008.json`
- Create: `data/explanations/90009.json`

**Interfaces:**
- Consumes: official transformed questions and explanation JSON arrays.
- Produces: `applyAcademicExplanations(questions, records, sourceRegistry) -> Question[]` and `academicExplanationSummary`.

- [ ] **Step 1: Create empty JSON arrays and write failing merge tests**

```js
test("merges a valid record and resolves canonical source metadata", () => {
  const merged = applyAcademicExplanations([question], [record], {
    "osha-act": {
      title: "職業安全衛生法",
      url: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060001",
      grade: "A",
      checkedAt: "2026-08-19",
    },
  });
  assert.equal(merged[0].explanationStatus, "full-v2");
  assert.equal(merged[0].sourceRefs[0].locator, "第6條");
  assert.equal(merged[0].sourceRefs[0].grade, "A");
});

test("throws on duplicate authored question IDs", () => {
  assert.throws(() => applyAcademicExplanations([question], [record, record], registry), /重複解析題號 Q1/);
});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test tests/explanation-merge.test.mjs`

Expected: FAIL because the merge layer does not exist.

- [ ] **Step 3: Implement registry resolution and merge**

```js
export function applyAcademicExplanations(questions, records, registry) {
  const authored = new Map();
  for (const record of records) {
    if (authored.has(record.questionId)) throw new Error(`重複解析題號 ${record.questionId}`);
    authored.set(record.questionId, record);
  }
  return questions.map((question) => {
    const record = authored.get(question.id);
    if (!record) return question;
    const validation = validateFullExplanation(question, record, registry);
    if (!validation.valid) throw new Error(validation.errors.join("\n"));
    return {
      ...question,
      explanationStatus: "full-v2",
      explanationParts: record,
      sourceRefs: record.sourceRefs.map((ref) => ({ ...registry[ref.sourceId], ...ref })),
    };
  });
}
```

- [ ] **Step 4: Populate the registry with official source IDs**

Include stable entries for the Occupational Safety and Health Act, its enforcement rules, management measures, facilities rules, training rules, labor standards laws, environmental laws, ethics guidance, energy guidance, and the five official question-bank PDFs. Every entry has `title`, exact `url`, `grade`, `version`, and `checkedAt`.

- [ ] **Step 5: Run tests and verify GREEN**

Run: `node --test tests/explanation-merge.test.mjs`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add lib/explanations data/explanations tests/explanation-merge.test.mjs
git commit -m "feat: add academic explanation merge layer"
```

### Task 3: Coverage Reporter and Completion Counters

**Files:**
- Create: `scripts/report-explanation-gaps.mjs`
- Create: `tests/explanation-coverage.test.mjs`
- Modify: `lib/questions.mjs`

**Interfaces:**
- Consumes: merged `officialAcademicQuestions`.
- Produces: `getAcademicExplanationCoverage(questions)` with totals by subject, chapter, status, and conflict state.

- [ ] **Step 1: Write a failing literal coverage test**

```js
test("reports exact official inventory before authoring", () => {
  const report = getAcademicExplanationCoverage(officialAcademicQuestions);
  assert.deepEqual(report.inventory, {
    "22200-wi01": 375,
    "22200-wi02": 96,
    "22200-wi03": 461,
    "90006": 100,
    "90007": 100,
    "90008": 99,
    "90009": 99,
  });
  assert.equal(report.total, 1328);
});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test tests/explanation-coverage.test.mjs`

Expected: FAIL because the coverage function does not exist.

- [ ] **Step 3: Implement one-pass coverage calculation and CLI output**

The CLI exits non-zero when passed `--require-complete` and any record is not `full-v2`. Without that flag, it prints exact incomplete IDs grouped by file so authors can work without scanning the UI.

- [ ] **Step 4: Merge records in `lib/questions.mjs` and derive dashboard counts**

```js
const rawOfficialAcademicQuestions = officialBankSources.flatMap(transformSource);
export const officialAcademicQuestions = applyAcademicExplanations(
  rawOfficialAcademicQuestions,
  academicExplanationRecords,
  academicSourceRegistry,
);
export const academicExplanationSummary = getAcademicExplanationCoverage(officialAcademicQuestions);
```

Also preserve `sourceChapter: question.chapter` inside `transformOfficialQuestion` so coverage and chapter tests do not infer chapters from display labels.

- [ ] **Step 5: Run tests and verify GREEN**

Run: `node --test tests/explanation-coverage.test.mjs tests/question-bank.test.mjs`

Expected: PASS with total 1,328 and the current authored count reported accurately.

- [ ] **Step 6: Commit**

```bash
git add scripts/report-explanation-gaps.mjs tests/explanation-coverage.test.mjs lib/questions.mjs
git commit -m "feat: report academic explanation coverage"
```

### Task 4: Author and Validate 22200 Chapter 1

**Files:**
- Modify: `data/explanations/22200-wi01.json`
- Create: `tests/explanations-22200-wi01.test.mjs`

**Interfaces:**
- Consumes: 375 official questions whose `chapter` is `wi01`.
- Produces: exactly 375 valid records keyed by `OFF-22200-<source id>`.

- [ ] **Step 1: Write the failing chapter-completeness test**

```js
test("all 375 chapter-one questions have valid full-v2 explanations", () => {
  const chapter = officialAcademicQuestions.filter((q) => q.subjectCode === "22200" && q.sourceChapter === "wi01");
  assert.equal(chapter.length, 375);
  assert.equal(chapter.filter((q) => q.explanationStatus === "full-v2").length, 375);
  for (const question of chapter) {
    assert.equal(validateFullExplanation(question, question.explanationParts, academicSourceRegistry).valid, true, question.id);
  }
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `node --test tests/explanations-22200-wi01.test.mjs`

Expected: FAIL and list all missing `wi01` IDs.

- [ ] **Step 3: Author all 375 records in official-question order**

Use `node scripts/report-explanation-gaps.mjs --subject 22200 --chapter wi01` as the work queue. For each record, cite the governing article/page and write all four option reasons. For the 2026 amendment topics, add `conflictNote` with effective date and current-exam judgment.

- [ ] **Step 4: Run chapter and conflict tests**

Run: `node --test tests/explanations-22200-wi01.test.mjs tests/law-conflicts.test.mjs`

Expected: PASS, 375/375 `full-v2`, no pending 2026 conflict record in this chapter.

- [ ] **Step 5: Commit**

```bash
git add data/explanations/22200-wi01.json tests/explanations-22200-wi01.test.mjs
git commit -m "content: complete 22200 chapter-one explanations"
```

### Task 5: Author and Validate Remaining 22200 Chapters

**Files:**
- Modify: `data/explanations/22200-wi02.json`
- Modify: `data/explanations/22200-wi03.json`
- Create: `tests/explanations-22200-remaining.test.mjs`

**Interfaces:**
- Consumes: 96 `wi02` questions and 461 `wi03` questions.
- Produces: 557 valid records; together with Task 4, 932/932 professional questions are `full-v2`.

- [ ] **Step 1: Write failing exact-count tests**

Assert literal counts 96, 461, and professional total 932. For every merged question, assert complete option coverage and at least one resolved grade-A source for law/formula claims.

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test tests/explanations-22200-remaining.test.mjs`

Expected: FAIL with missing IDs grouped under `wi02` and `wi03`.

- [ ] **Step 3: Author `wi02` records**

Cover management organization, plans, risk assessment, contracting, training, health service, emergency response, and audit questions. Match every numeric threshold to a source locator and checked date.

- [ ] **Step 4: Run the `wi02` subset**

Run: `node scripts/report-explanation-gaps.mjs --subject 22200 --chapter wi02 --require-complete`

Expected: exit 0 and `96/96`.

- [ ] **Step 5: Author `wi03` records in source order**

Cover safety engineering, occupational hygiene, chemical hazards, machinery, construction, fire/explosion, electrical safety, ventilation, noise, heat, confined space, and calculation questions. Formula questions include the formula locator and unit note in `keyPoint`.

- [ ] **Step 6: Run professional coverage**

Run: `node --test tests/explanations-22200-remaining.test.mjs && node scripts/report-explanation-gaps.mjs --subject 22200 --require-complete`

Expected: PASS and `932/932`.

- [x] **Step 7: Commit**

```bash
git add data/explanations/22200-wi02.json data/explanations/22200-wi03.json tests/explanations-22200-remaining.test.mjs
git commit -m "content: complete all 22200 professional explanations"
```

### Task 6: Author and Validate Four Common Subjects

**Files:**
- Modify: `data/explanations/90006.json`
- Modify: `data/explanations/90007.json`
- Modify: `data/explanations/90008.json`
- Modify: `data/explanations/90009.json`
- Create: `tests/explanations-common-subjects.test.mjs`

**Interfaces:**
- Consumes: 100 + 100 + 99 + 99 official common-subject questions.
- Produces: 398 valid `full-v2` records and final academic total 1,328/1,328.

- [ ] **Step 1: Write failing literal-count and source-domain tests**

Assert each subject count, `full-v2` count, option coverage, and that resolved sources use official government domains. The test must fail if a generic question-bank PDF is the only source for a substantive explanation.

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test tests/explanations-common-subjects.test.mjs`

Expected: FAIL with the four missing subject groups.

- [ ] **Step 3: Author 90006 and 90007**

Use occupational-safety regulations for 90006 and the official work-ethics/reference materials identified in the source registry for 90007. Explain every distractor without introducing employer-policy assumptions absent from the official material.

- [ ] **Step 4: Author 90008 and 90009**

Use official environmental and energy-conservation sources. Preserve exact applicability conditions for emissions, waste, water, electricity, fuel, and carbon-related statements.

- [ ] **Step 5: Run full coverage gate**

Run: `node --test tests/explanations-common-subjects.test.mjs && node scripts/report-explanation-gaps.mjs --require-complete`

Expected: PASS and exact summary `1328/1328 full-v2, 0 incomplete`.

- [ ] **Step 6: Commit**

```bash
git add data/explanations/90006.json data/explanations/90007.json data/explanations/90008.json data/explanations/90009.json tests/explanations-common-subjects.test.mjs
git commit -m "content: complete all common-subject explanations"
```

### Task 7: Structured Review UI and Offline Parity

**Files:**
- Modify: `app/ExamApp.tsx`
- Modify: `app/globals.css`
- Modify: `scripts/build-offline.mjs`
- Modify: `tests/rendered-html.test.mjs`
- Modify: `tests/offline-artifact.test.mjs`

**Interfaces:**
- Consumes: questions containing `explanationParts` and resolved `sourceRefs`.
- Produces: identical structured explanation sections online and offline.

- [x] **Step 1: Write failing rendered-output tests**

Assert that a fully explained result exposes these semantic labels: `正解理由`, `選項逐項判讀`, `官方依據`, `核心考點`, `應考提示`. Assert the homepage summary is derived from `academicExplanationSummary`, not a literal 1,328 string.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run build && node --test tests/rendered-html.test.mjs tests/offline-artifact.test.mjs`

Expected: FAIL because the current UI renders one flat explanation string.

- [x] **Step 3: Implement a focused `ExplanationPanel` component**

Create `app/ExplanationPanel.tsx` with props `{ question, defaultOpen }`. Render option reasons in option order, source links with locators, and conflict note only when present. Use native `<details>` for long sections and preserve keyboard behavior.

- [x] **Step 4: Add completion and filter controls**

Homepage shows exact full/pending/conflict counts. Result review supports filters `全部`, `答錯`, `修法題`, and `解析完整`. Filtering derives from existing results and question metadata without duplicating answer state.

- [x] **Step 5: Update offline rendering**

Generate the same five labeled sections from `explanationParts`; the offline artifact must contain no external scripts/styles and must include all source titles/locators as text even when links cannot be opened.

- [x] **Step 6: Run UI and offline tests**

Run: `npm run lint && npm test`

Expected: PASS, including offline inline-script syntax compilation.

- [ ] **Step 7: Commit**

```bash
git add app/ExplanationPanel.tsx app/ExamApp.tsx app/globals.css scripts/build-offline.mjs tests/rendered-html.test.mjs tests/offline-artifact.test.mjs
git commit -m "feat: render structured academic explanations"
```

### Task 8: Final Academic Audit and Checkpoint

**Files:**
- Modify: `tests/question-bank.test.mjs`
- Modify: `docs/superpowers/plans/2026-08-19-academic-full-explanations.md`

**Interfaces:**
- Consumes: all 1,328 merged questions and both renderers.
- Produces: a zero-gap release gate and deployed academic-completion milestone.

- [x] **Step 1: Add the final failing release gate before the last content batch lands**

```js
test("all official academic questions are release-ready full-v2 records", () => {
  assert.equal(officialAcademicQuestions.length, 1328);
  assert.equal(officialAcademicQuestions.filter((q) => q.explanationStatus === "full-v2").length, 1328);
  assert.equal(getAcademicExplanationCoverage(officialAcademicQuestions).incomplete, 0);
});
```

- [x] **Step 2: Run the complete validation suite**

Run: `npm run lint && npm test && node scripts/report-explanation-gaps.mjs --require-complete`

Expected: all tests PASS and zero missing IDs.

- [ ] **Step 3: Start agent preview and exercise representative paths**

Open the agent preview, answer a single-choice, multiple-choice, common-subject, and 2026 conflict question, submit, expand every structured section, and verify no console error.

- [ ] **Step 4: Checkpoint and verify deployment**

Run the Sites checkpoint command for `/workspace/sites/osh-b-exam-2026`, monitor the immutable deployment to terminal status, then perform the required direct main-agent deployment-status verification.

- [ ] **Step 5: Commit plan completion markers**

```bash
git add docs/superpowers/plans/2026-08-19-academic-full-explanations.md tests/question-bank.test.mjs
git commit -m "test: enforce complete academic explanations"
```

Local audit handoff (2026-08-22): the release gate, lint, 262-test full suite,
strict zero-gap report, production build, artifact validation, focused
online/offline parity suite—including execution of the inline formal selector,
safe eligibility filter, and exhaustive academic option-subset scoring—and patch
hygiene all pass. Step 3
preview exercise and Step 4 checkpoint/deployment verification remain explicitly
assigned to the parent controller; this local audit does not claim deployment
completion.
