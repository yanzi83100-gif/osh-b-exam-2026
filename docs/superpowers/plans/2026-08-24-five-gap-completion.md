# 職安乙級五大缺口完成 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成法規雙軌、264 題重分類、十年索引、非計算術科、2026 猜題，並恢復新手村圖解後同步線上與離線版。

**Architecture:** 各領域使用獨立純資料模型與驗證器，再由既有題庫載入器、React 畫面及離線建置器共同消費。所有新增資料先通過來源、狀態與計分規則測試，才進入可作答題池。

**Tech Stack:** Node.js ESM、React 19、Vinext、Node test runner、單檔離線 HTML。

**Spec:** `docs/superpowers/specs/2026-08-24-five-gap-completion-design.md`

## Global Constraints

- 歷史官方題依原公布答案計分；2026 新法只能在新法專練計分。
- 不虛構官方歷屆試卷、回憶題或保密術科原題。
- 線上及離線使用相同資料與評分函式。
- 所有功能以失敗測試開始，通過後才提交。

---

### Task 1: 恢復新手村即時解答與圖解

**Files:**
- Create: `lib/beginner-instant-feedback.mjs`
- Create: `lib/skill/beginner-explanation.mjs`
- Create: `lib/skill/visual-model.mjs`
- Create: `app/SkillBeginnerExplanation.tsx`
- Create: `app/SkillDiagram.tsx`
- Modify: `app/ExamApp.tsx`
- Modify: `scripts/build-offline.mjs`
- Test: `tests/beginner-instant-feedback.test.mjs`
- Test: `tests/skill-beginner-explanation.test.mjs`
- Test: `tests/skill-visual-model.test.mjs`

**Interfaces:**
- Produces: `confirmBeginnerAnswer(state, questionId)`, `canRevealBeginnerFeedback(...)`, `buildSkillBeginnerExplanation(question)`, `buildSkillVisualModel(question)`。

- [ ] 先寫確認前隱藏、確認後鎖定與顯示的失敗測試。
- [ ] 實作純狀態函式並通過測試。
- [ ] 先寫 390 題白話解析與八領域 SVG 模型完整性失敗測試。
- [ ] 實作解析、React 顯示及離線同內容輸出。
- [ ] 執行相關測試並提交。

### Task 2: 法規雙軌計分與264題重分類

**Files:**
- Create: `lib/law/grading-mode.mjs`
- Create: `lib/law/conflict-classification.mjs`
- Modify: `lib/explanations/index.mjs`
- Modify: `lib/exam-logic.mjs`
- Modify: `app/ExplanationPanel.tsx`
- Test: `tests/law-dual-grading.test.mjs`
- Test: `tests/law-conflict-reclassification.test.mjs`

**Interfaces:**
- Produces: `resolveQuestionKey(question, mode)`, `classifyLawConflict(question)`, `summarizeConflictClasses(questions)`。

- [ ] 寫歷史模式永遠保留原公布答案、新法模式不得靜默覆寫的失敗測試。
- [ ] 實作計分模式並接入評分函式。
- [ ] 寫264題逐題分類、總數守門與排除條件失敗測試。
- [ ] 實作分類器與顯示卡。
- [ ] 執行全法規測試並提交。

### Task 3: 2017–2026 可驗證資料索引

**Files:**
- Create: `data/history/2017-2026-index.json`
- Create: `lib/history/index.mjs`
- Create: `app/HistoryIndexPanel.tsx`
- Test: `tests/ten-year-index.test.mjs`

**Interfaces:**
- Produces: `historyIndex`, `validateHistoryEntry(entry)`, `summarizeHistoryCoverage(index)`。

- [ ] 寫十年度齊全、來源類型限制與不得把參考題冒充歷屆卷的失敗測試。
- [ ] 依官方可驗證資料建立十年度索引；無公開卷年度標示 unavailable。
- [ ] 加入年度、梯次、來源與題數介面。
- [ ] 執行測試並提交。

### Task 4: 非計算術科情境題庫

**Files:**
- Create: `lib/skill/scenario-schema.mjs`
- Create: `data/skill/scenario-questions.json`
- Create: `app/SkillScenarioPanel.tsx`
- Modify: `lib/client-question-loader.mjs`
- Test: `tests/skill-scenario-bank.test.mjs`

**Interfaces:**
- Produces: `validateScenarioQuestion(question)`, `skillScenarioQuestions`；每題含 `scoringPoints`、`plainExplanation`、`sourceRefs`、`origin`。

- [ ] 寫十領域、配分總和、來源與非官方標示的失敗測試。
- [ ] 建立十領域各 10 題、共 100 題逐題可證明的情境題與白話解析。
- [ ] 接入新手、穩定、必考取三階段與離線建置。
- [ ] 執行測試並提交。

### Task 5: 2026 自編猜題系統

**Files:**
- Create: `lib/prediction/schema.mjs`
- Create: `data/prediction/2026.json`
- Create: `app/PredictionPanel.tsx`
- Test: `tests/prediction-2026.test.mjs`

**Interfaces:**
- Produces: `validatePredictionQuestion(question)`, `predictionQuestions2026`；每題含 `predictionBasis`、`confidence`、`sourceRefs`、`officialStatus`。

- [ ] 寫依據、來源、信心層級與禁止官方冒稱的失敗測試。
- [ ] 建立 100 題由修法、公開題頻率與能力規範支持的自編題。
- [ ] 加入獨立模式及離線版，不混入官方歷史題池。
- [ ] 執行測試並提交。

### Task 6: 整合、手機與離線發布

**Files:**
- Modify: `app/ExamApp.tsx`
- Modify: `app/globals.css`
- Modify: `scripts/build-offline.mjs`
- Modify: `README.md`
- Test: `tests/offline-artifact.test.mjs`
- Test: `tests/skill-release-gate.test.mjs`

**Interfaces:**
- Consumes: Tasks 1–5 全部公開介面。

- [ ] 寫線上／離線題數、答案、模式及文字一致性失敗測試。
- [ ] 精簡首頁並加入五區入口、手機無溢位樣式。
- [ ] 執行 `npm test`、`npm run lint`、解析完整度及 artifact gate。
- [ ] 啟動 Agent preview，實際驗證手機主要流程與瀏覽器錯誤。
- [ ] 建立 checkpoint，確認正式部署成功後交付網站與單機 HTML。
