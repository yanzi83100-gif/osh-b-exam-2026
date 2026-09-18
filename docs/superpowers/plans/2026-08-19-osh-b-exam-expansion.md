# 2026 職安乙級正式學科擴充 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把既有示範題網站擴充成可實際完成 80 題、100 分鐘、100 分制的乙級學科模擬測驗，並保留官方版本與解析成熟度。

**Architecture:** 題庫資料與互動狀態分離；純 JavaScript 模組負責題庫轉換、正式組卷、洗牌、計分、倒數與門檻判讀，React 只負責顯示與使用者操作。正式組卷固定抽 44 題專業單選、20 題專業複選，以及四項共同科目各 4 題單選。

**Tech Stack:** Vinext、React 19、TypeScript、ES modules、Node test runner、ChatGPT Sites。

**Spec:** `docs/superpowers/specs/2026-08-18-osh-b-exam-site-design.md`

## Global Constraints

- 正式學科為 60 題單選、20 題複選、100 分鐘、滿分 100 分。
- 四項共同科目 90006、90007、90008、90009 各抽 4 題。
- 複選必須完全相符才得 2 分，答錯不倒扣。
- 正式計分池只接受來源信度 A 或 B。
- 官方題庫答案與完整法規解析必須分開標示。
- 結果同時顯示官方 60 分及格線與階段安全分數。

---

### Task 1: 正式組卷、計時與雙門檻純函式

**Files:**
- Modify: `lib/exam-logic.mjs`
- Test: `tests/exam-logic.test.mjs`

**Interfaces:**
- Produces: `shuffleQuestions(items, random)`、`selectFormalAcademicExam(questions, options)`、`tickTimer(seconds)`、`getScoreOutcome(score, safetyTarget)`。

- [ ] **Step 1: Write failing tests**：要求正式組卷恰為 80 題、60 題單選、20 題複選、四項共同科目各 4 題，且洗牌不再固定取前 N 題。
- [ ] **Step 2: Verify RED**：執行 `node --test tests/exam-logic.test.mjs`，確認因缺少新匯出而失敗。
- [ ] **Step 3: Implement minimal pure functions**：以注入式亂數進行 Fisher-Yates 洗牌；題數不足時丟出可讀錯誤；倒數 1 秒後回傳 0 與 `expired: true`；分數回傳官方及格與安全目標兩種布林值。
- [ ] **Step 4: Verify GREEN**：執行 `node --test tests/exam-logic.test.mjs`，確認全部通過。

### Task 2: 官方公開題庫轉換與來源治理

**Files:**
- Create: `data/official/*.json`
- Modify: `lib/questions.mjs`
- Test: `tests/question-bank.test.mjs`

**Interfaces:**
- Produces: `officialAcademicQuestions`、`allQuestions`、`questionBankSummary`。

- [ ] **Step 1: Write failing tests**：要求 22200 專業題庫至少有 44 題單選及 20 題複選，四項共同科目各至少 4 題，所有題目都有官方 PDF 網址、版本、來源信度及答案。
- [ ] **Step 2: Verify RED**：執行 `node --test tests/question-bank.test.mjs`，確認缺少匯出而失敗。
- [ ] **Step 3: Import source snapshots**：保留 22200 A15、90006 A18、90007 A17、90008 A16、90009 A11 的原始結構，轉成網站共同題型；解析未完成者標為 `official-answer-only`。
- [ ] **Step 4: Verify GREEN**：執行 `node --test tests/question-bank.test.mjs`，確認題數、唯一 ID、答案格式與來源資料全部通過。

### Task 3: 80 題作答與結果介面

**Files:**
- Modify: `app/ExamApp.tsx`
- Modify: `app/globals.css`
- Test: `tests/rendered-html.test.mjs`

**Interfaces:**
- Consumes: `selectFormalAcademicExam`、`tickTimer`、`getScoreOutcome`、`allQuestions`。
- Produces: 20 題新手、40 題穩定、80 題必考取測驗；到時自動交卷；雙門檻結果；題目來源與解析狀態標章。

- [ ] **Step 1: Write failing rendered assertions**：要求首頁顯示「80 題全真模擬」、官方 60 分及安全目標文字，不再顯示未證實的術科 120 分鐘。
- [ ] **Step 2: Verify RED**：執行指定測試，確認新文字尚未出現。
- [ ] **Step 3: Implement interface**：必考取學科按鈕啟動正式 80 題；計時歸零自動交卷；結果依三種狀態顯示；80 題題號區在手機採可收合面板。
- [ ] **Step 4: Verify GREEN**：執行完整單元測試與建置。

### Task 4: 視覺互動驗證與發布

**Files:**
- Modify when defects are found: `app/ExamApp.tsx`, `app/globals.css`

**Interfaces:**
- Produces: 可在桌機與手機完成的第一階段正式學科里程碑。

- [ ] **Step 1: Start agent preview**：開啟首頁並確認頁面身分、非空白、無框架錯誤及主控台健康。
- [ ] **Step 2: Exercise desktop flow**：開始 80 題、作答單選與複選、標記、跳題、交卷並查看雙門檻與來源。
- [ ] **Step 3: Exercise mobile flow**：在手機尺寸開合題號面板、跳到後段題號、作答與交卷。
- [ ] **Step 4: Run final verification and checkpoint**：執行 `npm test`、預覽檢查與 Sites checkpoint；只在部署狀態成功後回報網址。
