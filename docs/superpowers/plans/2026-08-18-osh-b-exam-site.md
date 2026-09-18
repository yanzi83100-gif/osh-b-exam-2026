# 2026 職安乙級必考取訓練系統 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立可發布、可作答、可評分並能追溯答案來源的職安乙級模擬測驗網站。

**Architecture:** 以 React 客戶端應用管理測驗狀態，以純 JavaScript 模組處理題庫與評分，讓評分規則可由 Node 測試直接驗證。第一個里程碑使用裝置端保存，後續再加入 Sites 持久化資料庫以支援跨裝置同步。

**Tech Stack:** Vinext、React 19、TypeScript、CSS、Node test runner、ChatGPT Sites。

## Global Constraints

- 網站必須顯示「非官方模擬系統」。
- 未附官方來源與查核日期的題目不得進入正式抽題池。
- 學科複選題只有答案全對才給分，答錯不倒扣。
- 正式學科規格為 60 題單選、20 題複選、100 分鐘。
- 所有介面使用正體中文與臺灣用語。

---

### Task 1: 評分核心與已查核題庫

**Files:**
- Create: `lib/exam-logic.mjs`
- Create: `lib/questions.mjs`
- Test: `tests/exam-logic.test.mjs`

**Interfaces:**
- Produces: `scoreQuestion(question, answer)`、`gradeAnswers(questions, answers)`、`evaluateBeginnerGate(roundScores)`、`verifiedQuestions`。

- [ ] **Step 1: Write the failing test**：測試單選、複選完全相符、數值容許誤差、總分與四輪門檻。
- [ ] **Step 2: Run test to verify it fails**：`node --test tests/exam-logic.test.mjs`，預期缺少模組而失敗。
- [ ] **Step 3: Write minimal implementation**：建立純函式與首批已查核題庫。
- [ ] **Step 4: Run test to verify it passes**：`node --test tests/exam-logic.test.mjs`，預期全部通過。

### Task 2: 技能檢定式互動介面

**Files:**
- Create: `app/ExamApp.tsx`
- Modify: `app/page.tsx`
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`
- Test: `tests/rendered-html.test.mjs`

**Interfaces:**
- Consumes: `verifiedQuestions`、`gradeAnswers`。
- Produces: 儀表板、作答頁、結果頁及裝置端進度。

- [ ] **Step 1: Write the failing test**：要求輸出包含網站標題、非官方標示與測驗入口。
- [ ] **Step 2: Run test to verify it fails**：`npm test`，預期新內容斷言失敗。
- [ ] **Step 3: Write minimal implementation**：完成首頁、題號面板、計時、標記、交卷與解析。
- [ ] **Step 4: Run test to verify it passes**：`npm test`，預期全部通過。

### Task 3: 視覺與互動驗證

**Files:**
- Modify: `app/ExamApp.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: 已完成的測驗流程。
- Produces: 桌機、平板與手機均可用的發布版本。

- [ ] **Step 1: Start agent preview**：啟動 Sites 預覽並開啟首頁。
- [ ] **Step 2: Exercise primary flow**：選階段、開始、作答、標記、交卷及查看解析。
- [ ] **Step 3: Fix defects**：修正預覽中發現的版面與互動問題。
- [ ] **Step 4: Verify production build**：執行完整測試並建立 Sites checkpoint。

