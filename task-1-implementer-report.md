# Task 1 Implementer Report

## Status

DONE — 術科公式契約、官方來源登錄、純計算引擎與既有 250 題結構化遷移已完成。

## Commit

- `feat: validate structured skill calculations`（本報告所在提交）

## Delivered

- 新增 `calculateFormula(formulaKey, variables)` 與五個完整 `skillFormulaDefinitions`。
- 新增職安署職災統計官方來源 registry 與逐公式精確 locator。
- 新增 `validateSkillQuestion(question, registry)`，拒絕未知公式、非有限值、負值、零分母、缺少結構化解析、顯示值不一致、不可重算答案與未登錄 locator。
- `recalculateSkillAnswer` 已委派純計算引擎。
- 既有 250 題保留 ID、`numericAnswer` 與 stage 分布，並補齊 `formulaCard`、`solutionSteps`、`verification`、`quickTip`、`lossWarning`、`skillDomain`、`problemType`、`sourceRefs`。
- 標準答案要求與引擎結果精確一致；作答 tolerance 不會掩蓋題庫標準答案漂移。

## Verification

- `node --test tests/skill-schema.test.mjs tests/skill-bank.test.mjs` — PASS，10/10。
- `npm test` — PASS，254/254。
- `npm run lint` — PASS，0 errors。
- `npm run build` — PASS，Sites artifact validated。
- `node scripts/report-explanation-gaps.mjs --require-complete` — PASS，1328/1328 `full-v2`、0 incomplete。
- `npm run validate:artifact` — PASS。
- `node scripts/build-offline.mjs` — PASS。
- `node --test tests/offline-artifact.test.mjs` — PASS，1/1。

## Concerns / follow-up

- 無阻擋問題。
- 本 Task 僅交付資料與計算契約；結構化術科解析的線上／離線呈現屬 plan Task 4。
- 建置仍顯示既有的 proxy、chunk-size 與 Vinext route-classification 警告，未造成失敗。
- 未修改官方學科 snapshots；完整測試持續驗證 1,328 題與正式 80 題組卷/no-leak。
