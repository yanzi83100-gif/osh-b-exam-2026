# Task 1 Fix Round 1 Report

## Status

DONE — `task-1-review.md` 的兩項 P1 與一項 P2 已依嚴格 TDD 修正。

## Commit

- `fix: harden structured skill validation`（本報告所在提交）
- 保留既有 Task 8 commit `9ded8ea3c9e313fe85167f7c10ee9c9c91250fb0`，未回退其變更。

## Corrections

- 250 題 verification 改為依各題變數與答案產生的具體反算、量綱、整數或合理範圍結果；五個公式族各有 50 個不同 verification。
- 總合傷害指數保留六位中間值再反算，使畫面顯示的算式本身可重現乘積。
- `__proto__`、`constructor`、`toString` 等 prototype-inherited 名稱使用 own-property lookup；計算器以未知公式拒絕，validator 回傳 `{ valid: false, errors }` 而不拋出。
- 計算器與 schema 拒絕缺少或額外 variables；formula-card variables / variableUnits 必須具有完全相同的鍵集合。
- schema 強制頂層 tolerance 等於公式定義、`answerDisplay` 等於標準答案顯示精度，並以公式定義的 prompt token 驗證題幹顯示值。
- 新增 generic-verification、prototype-key、exact-key、tolerance、answerDisplay、prompt 與顯示算式精度 mutation/regression tests。

## Verification

- `node --test tests/skill-schema.test.mjs tests/skill-bank.test.mjs` — PASS，16/16。
- `npm test` — PASS，262/262。
- `npm run lint` — PASS，0 errors。
- `npm run build` — PASS，Sites artifact validated。
- `npm run validate:artifact` — PASS。
- `node scripts/build-offline.mjs` — PASS。
- `node --test tests/offline-artifact.test.mjs` — PASS，1/1。
- `node scripts/report-explanation-gaps.mjs --require-complete` — PASS，1328/1328、0 incomplete。

## Concerns

- 無阻擋問題。
- 建置仍有既存 proxy、chunk-size 與 Vinext route-classification 警告，均未造成失敗。
- 共享工作樹中的 `tests/question-bank.test.mjs` 與 Task 7/8 review 檔屬其他代理；本提交不包含、不修改或回退它們。
