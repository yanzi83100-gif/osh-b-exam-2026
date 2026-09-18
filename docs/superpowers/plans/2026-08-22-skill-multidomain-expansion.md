# 術科多領域擴充 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在既有 253 題術科題庫上，新增至少七個具官方公式依據的領域與 140 題可重算練習，使每個領域涵蓋直接代入、單位換算、反求未知數、跨公式整合，並在線上與單機版顯示公式、步驟、驗算、快解提示及失分警報。

**Architecture:** 將公式定義、純計算引擎、題目產生器與 UI 呈現分離。每題只保存 `formulaKey`、原始變數、顯示精度及結構化解題資料；`numericAnswer` 必須由同一計算引擎生成與驗證，線上及離線共用同一題庫資料。

**Tech Stack:** Node.js 24 ESM、React 19/Vinext、Node test runner、單一離線 HTML。

**Spec:** `docs/superpowers/specs/2026-08-19-full-explanations-and-skill-expansion-design.md`

## Global Constraints

- 不使用、破解或冒充保密術科原題；所有新增題目明示為依官方公式產生的自編練習。
- 沒有可追溯官方公式、適用條件與單位依據的領域不得列為 `verified`。
- 每題答案必須能由顯示變數重新計算；最後一步才四捨五入，容許誤差與精度規則明示。
- 每個啟用領域至少包含直接代入、單位換算、反求未知數、跨公式整合四種題型。
- 每題必須具 `formulaCard`、`solutionSteps`、`verification`、`quickTip`、`lossWarning`、官方來源及精確 locator。
- 零值、負值、除以零、換算邊界及四捨五入邊界必須有驗證或明確拒絕規則。
- 線上與離線版使用同一題目資料及同一評分語義。
- 正式學科 1,328 題、80 題組卷及非計分題 no-leak 不得退步。

---

### Task 1: 術科公式契約、來源登錄與純計算引擎

**Files:**
- Create: `lib/skill/schema.mjs`
- Create: `lib/skill/source-registry.mjs`
- Create: `lib/skill/formulas.mjs`
- Modify: `lib/skill-bank.mjs`
- Create: `tests/skill-schema.test.mjs`
- Modify: `tests/skill-bank.test.mjs`

**Interfaces:**
- Produces: `validateSkillQuestion(question, registry) -> { valid, errors }`。
- Produces: `calculateFormula(formulaKey, variables) -> number` 與 `skillFormulaDefinitions`。
- Consumes: 既有 FR、SR、總合傷害指數及反求題，輸出欄位保持相容。

- [x] **Step 1: 寫紅測試**

驗證缺少五項解題欄位、未知 `formulaKey`、缺官方 locator、非有限答案、除零與顯示值無法重算時必須失敗；既有五公式答案保持一致。

- [x] **Step 2: 執行紅測試**

Run: `node --test tests/skill-schema.test.mjs tests/skill-bank.test.mjs`

Expected: FAIL，因新契約與純計算引擎尚未存在。

- [x] **Step 3: 建立公式定義與驗證器**

每個公式定義至少包含 `key`、`domain`、`title`、`expression`、`variableUnits`、`precision`、`tolerance`、`sourceRefs`、`calculate`。驗證器重新計算答案並比對 `numericAnswer`，拒絕未知鍵、非有限值及缺少結構化解題資料。

- [x] **Step 4: 遷移既有 250 題**

保留題號、題意、答案與分期，補齊公式卡、步驟、驗算、快解及失分警報；既有 `recalculateSkillAnswer` 改為委派 `calculateFormula`。

- [x] **Step 5: 驗證與提交**

Run: `npm test && npm run lint`

Commit: `feat: validate structured skill calculations`

### Task 2: 暴露、噪音與 WBGT 領域

**Files:**
- Create: `lib/skill/generators/exposure-noise-heat.mjs`
- Modify: `lib/skill/formulas.mjs`
- Modify: `lib/skill/source-registry.mjs`
- Modify: `lib/skill-bank.mjs`
- Create: `tests/skill-exposure-noise-heat.test.mjs`

**Interfaces:**
- Produces domains: `mixed-exposure`、`noise-dose`、`wbgt`。
- 每領域產生 20 題，共 60 題；四種題型每類至少 5 題。

- [x] **Step 1: 寫紅測試**

混合暴露驗證 `Σ(Ci/Ti)` 與 1 的判讀；噪音驗證時數／容許時間比值及百分比；WBGT 分別驗證室內／無日曬與戶外日曬公式、單位、反求與整合。測試四類題型覆蓋、答案重算及官方來源 locator。

- [x] **Step 2: 執行紅測試**

Run: `node --test tests/skill-exposure-noise-heat.test.mjs`

Expected: FAIL，因三領域尚未註冊。

- [x] **Step 3: 實作公式及 60 題產生器**

只採用勞動部／職安署現行官方公式；若噪音或 WBGT 的適用條件無法由官方來源精確證明，該公式不得啟用。

- [x] **Step 4: 邊界驗證**

包含總比值等於 1、時間 0、分貝／時間錯置、WBGT 加權係數和、負值與四捨五入邊界。

- [x] **Step 5: 全套驗證與提交**

Run: `npm test && npm run lint && node scripts/report-explanation-gaps.mjs --require-complete`

Commit: `feat: add exposure noise and heat skill drills`

**Task 2 implementation ledger（2026-08-22）：**

| 領域 | direct-substitution | unit-conversion | reverse-unknown | cross-formula-integration | 合計 |
| --- | ---: | ---: | ---: | ---: | ---: |
| mixed-exposure | 5 | 5 | 5 | 5 | 20 |
| noise-dose | 5 | 5 | 5 | 5 | 20 |
| wbgt | 5 | 5 | 5 | 5 | 20 |
| **Task 2 新增** | **15** | **15** | **15** | **15** | **60** |

公式題庫由 250 題增至 310 題；含既有 3 題非產生式術科題後，術科已驗證總數為 313 題。首頁與離線版的「可重算公式練習」只計具 `formulaKey`、`formulaCard`、`solutionSteps`、`verification`、`quickTip`、`lossWarning` 完整契約的 310 題，不將 3 題 legacy 題誤列為可重算。

**Task 2 review-fix ledger（2026-08-22）：**

- 噪音反求答案單位固定為小時；以未四捨五入值代回目標劑量，再分開記錄顯示捨入差值。
- 60 題皆改為含實際題值、算式與中間值的 canonical `solutionSteps`；schema 會拒絕竄改後的代入步驟。
- `cross-formula-integration` 具可檢驗的跨式／多步語義：混合暴露整合濃度比與百分比換算；噪音整合音壓級表容許時間與劑量；WBGT 整合日曬分流、時間換算與時量平均。
- 混合暴露濃度欄位使用具體 `ppm`，反求結果亦標示 `ppm`；噪音 locator 擴至第300條第1款第1目至第3目及附表。
- 線上與離線數值計分都加入只吸收浮點表示誤差的 machine-epsilon slack，使容許誤差兩端對稱含括。
- Round 2 release gate 不再信任題目頂層分類：schema 強制 `skillDomain === formula.domain` 及 `problemType === formula.problemType`，coverage 由 `formulaKey` 對應 registry 定義衍生；交換 WBGT UNIT/INT 標籤但維持 5/5/5/5 計數的 mutation 會被拒絕。

### Task 3: 通風、局排、風險矩陣與濃度換算領域

**Files:**
- Create: `lib/skill/generators/ventilation-risk-concentration.mjs`
- Modify: `lib/skill/formulas.mjs`
- Modify: `lib/skill/source-registry.mjs`
- Modify: `lib/skill-bank.mjs`
- Create: `tests/skill-ventilation-risk-concentration.test.mjs`

**Interfaces:**
- Produces domains: `dilution-ventilation`、`local-exhaust`、`risk-matrix`、`concentration-conversion`。
- 每領域產生 20 題，共 80 題；四種題型每類至少 5 題。

- [x] **Step 1: 寫紅測試**

驗證換氣量／換氣次數／體積／時間換算、`Q=VA` 與截面積、風險值 `可能性×嚴重度` 及控制優先順序、百分比／ppm／mg-m3 在公式適用條件內的換算；驗證四題型與來源。

- [x] **Step 2: 執行紅測試**

Run: `node --test tests/skill-ventilation-risk-concentration.test.mjs`

Expected: FAIL，因四領域尚未註冊。

- [x] **Step 3: 實作公式及 80 題產生器**

濃度換算凡涉及溫度、壓力或分子量，題幹必須顯示假設與所用值；風險矩陣必須綁定明示的矩陣版本，不把公司自訂尺度冒充全國唯一法定尺度。

- [x] **Step 4: 邊界驗證**

包含 m3/min 與 m3/s、圓管面積、零截面、負風量、矩陣上下界、百分比與 ppm 倍率、顯示值重算。

- [x] **Step 5: 全套驗證與提交**

Run: `npm test && npm run lint && node scripts/report-explanation-gaps.mjs --require-complete`

Commit: `feat: add ventilation risk and concentration drills`

**Task 3 implementation ledger（2026-08-22）：**

| 領域 | direct-substitution | unit-conversion | reverse-unknown | cross-formula-integration | 合計 |
| --- | ---: | ---: | ---: | ---: | ---: |
| dilution-ventilation | 5 | 5 | 5 | 5 | 20 |
| local-exhaust | 5 | 5 | 5 | 5 | 20 |
| risk-matrix | 5 | 5 | 5 | 5 | 20 |
| concentration-conversion | 5 | 5 | 5 | 5 | 20 |
| **Task 3 新增** | **20** | **20** | **20** | **20** | **80** |

- 公式題庫由310題增至390題；含3題既有非產生式術科題後，術科已驗證總數為393題；公式定義由18個增至34個。
- `formulaKey` 同時鎖定 canonical `skillDomain` 與 `problemType`；coverage 不信任可竄改的題目頂層分類。
- integrated 題均執行至少兩個實質步驟：房間體積與時間換算、圓管直徑與截面積、兩危害風險值比較、或 `%→ppm→mg/m³`。
- 風險題明示為公司自訂5×5乘積示例，逐題聲明並非法定唯一尺度；來源定位到職安署指引「方法非唯一、可自行設計基準及控制優先順序」。
- 涉及分子量的濃度題逐題顯示25°C、1 atm、分子量與24.45 L/mol假設；非標準溫壓會被計算引擎拒絕。
- 邊界涵蓋m³/min與m³/s、零截面、負風量、風險矩陣1與25上下界、非整數／越界等級、10,000倍換算及十進位half-up捨入。

**Task 3 review-fix ledger（Round 1，2026-08-22）：**

- 45題原僅重述換算結果的 verification 已改為可由題值逐步重算：ACH反求風量、`[m/s]×[m²]＝[m³/s]`與幾何／時間換算、百分比／ppm／mg/m³反向換算均顯示實際代入值。
- 16個Task 3公式、80題全數具公式專屬 structured verification metrics；schema 使用獨立重算 oracle 驗證，不以產生 verification 的 builder 字串自證，且每個公式的精確 metric mutation 均會被拒絕。
- 濃度契約明定`0% ≤ % (v/v) ≤ 100%`及`0 ppm ≤ ppm ≤ 1,000,000 ppm`；四條換算路徑拒絕負值、非有限值及超上限值，並接受0、100%與1,000,000 ppm合法邊界。

### Task 4: 術科結構化結果 UI 與單機版一致性

**Files:**
- Create: `app/SkillSolutionPanel.tsx`
- Modify: `app/ExamApp.tsx`
- Modify: `app/globals.css`
- Modify: `scripts/build-offline.mjs`
- Modify: `tests/rendered-html.test.mjs`
- Modify: `tests/offline-artifact.test.mjs`

**Interfaces:**
- Consumes: 術科題目的 `formulaCard`、`solutionSteps`、`verification`、`quickTip`、`lossWarning`、`skillDomain`、`problemType`。
- Produces: 線上與離線一致的六段式術科解析與領域／題型篩選。

- [x] **Step 1: 寫紅測試**

斷言線上與離線皆出現「公式卡」「解題步驟」「驗算」「快解提示」「失分警報」「官方依據」，且結果值、單位、來源 locator 相同；手機版折疊區可鍵盤與觸控操作。

- [x] **Step 2: 執行紅測試**

Run: `npm run build && node --test tests/rendered-html.test.mjs tests/offline-artifact.test.mjs`

Expected: FAIL，因術科仍只顯示平面 explanation。

- [x] **Step 3: 實作共用顯示語義**

線上使用 `SkillSolutionPanel`；離線產生相同標籤、步驟順序與來源文字。長內容採 `<details>` 與 `content-visibility`，避免手機一次渲染全部解析。

- [x] **Step 4: 加入領域與題型篩選**

首頁及結果頁可辨識七個新增領域與四類題型；篩選只投影現有結果，不複製作答狀態。

- [x] **Step 5: 驗證與提交**

Run: `npm run lint && npm test && node scripts/validate-artifact.sh`

Commit: `feat: render structured skill solutions`

**Task 4 implementation ledger（2026-08-22）：**

- 線上新增 `SkillSolutionPanel`，公式題固定顯示「公式卡、解題步驟、驗算、快解提示、失分警報、官方依據」六段；學科仍使用既有五段 `ExplanationPanel`。
- 線上與離線都由同一題目的 `answerDisplay` 搭配公式 registry 的 `resultUnit` 顯示答案，並由 canonical source registry 解出每筆官方來源 title，再配題目 locator。
- 首頁可用八個領域選項（既有職災統計＋七個新增領域）與四題型篩選公式 catalog 及抽題池；結果頁的領域／題型篩選只投影既有 graded review items，作答 state 仍由原 `answers` 單一來源持有。
- 題庫文案由統計值推導：術科已驗證393題，其中390題具完整公式契約可重算，3題既有非公式練習不列入可重算數；線上術科抽題限制為完整公式題。
- 離線版保留單一 inline script、零外部 CSS／script／asset，序列化相同題庫並保留同一 machine-epsilon 數值評分語義；首頁與結果頁均支援領域／題型篩選。
- `<680px` 使用單欄六段版面、44px 原生 select／source target、可鍵盤操作的原生 `<details>`，並以 `content-visibility:auto`、`overflow-wrap:anywhere`、`min-width:0` 控制長解析與水平溢出風險。
- 雲端 Browser 對本機 `127.0.0.1:4173` 的連線被安全政策拒絕；因此未產生實機 screenshot／console 證據，改由 build 後 HTML/CSS/JS artifact、offline VM 語法與完整自動測試驗證，並在 implementer report 保留此限制。

### Task 5: 術科最終驗收與全站發行閘門

**Files:**
- Create: `tests/skill-release-gate.test.mjs`
- Modify: `tests/question-bank.test.mjs`
- Modify: `docs/superpowers/plans/2026-08-22-skill-multidomain-expansion.md`

**Interfaces:**
- Consumes: 全術科題庫、公式 catalog、線上／離線 renderer。
- Produces: 可阻擋缺公式、缺領域、缺題型、無法重算或兩版不一致的 release gate。

- [x] **Step 1: 建立 release gate**

斷言新增至少 140 題、既有外至少 7 個已驗證領域、每領域四類題型、每題五項解題資料與官方 locator、全部答案可重算、ID 唯一；同時學科維持 1328/1328。

- [x] **Step 2: 執行完整驗證**

Run: `npm run lint && npm test && node scripts/report-explanation-gaps.mjs --require-complete && node scripts/validate-artifact.sh`

Expected: 全數 PASS；任何公式、來源、題型或兩版差異都使發行失敗。

- [x] **Step 3: 檢查手機與離線主要流程（本地 artifact/runtime gate）**

本地執行學科單選、複選、修法題，以及術科四種題型的 payload、selector、scoring 與解析 renderer；以 production/offline artifact 驗證 `<details>`、手機單欄、44px controls 與 overflow guards。需實機量測的 console、focus、touch 與水平 overflow 保留給下列 controller preview gate。

- [x] **Step 4: 更新完成標記並提交**

Commit: `test: enforce multidomain skill release gate`

**Task 5 local release ledger（2026-08-22）：**

- `tests/skill-release-gate.test.mjs` 使用不呼叫 production `calculateFormula()`、schema validator 或 selection oracle 的獨立驗算層，逐一鎖定 34 個公式的欄位、領域、題型與算術；390/390 題均可由 `verification.metrics.displayedVariables` 的實際顯示字串重算，並以獨立 decimal half-up 規則得到相同 `numericAnswer`／`answerDisplay`。
- 題庫總數固定為 `393 = 390` 題完整公式練習 `+ 3` 題 legacy（`S-001` 至 `S-003`）；七個新增領域恰為 140 題，每域 20 題、四題型各 5 題，全部術科 ID 唯一。每題 `formulaCard`、`solutionSteps`、`verification`、`quickTip`、`lossWarning` 及 grade-A primary-official 精確 locator 均通過。
- release oracle 實際拒絕八類受控 mutation：重複 ID、缺少五欄之一、locator 占位、domain 漂移、顯示值漂移、答案漂移、維持 5/5/5/5 計數的題型互換、offline payload 截短；因此不以同一 builder/helper 自證。
- online canonical skill payload 與 offline `BANK.skill` 393 題完整 JSON 相同；390 題各自驗證精確值、字串值、正負 tolerance 邊界、正負邊界外與非數值共七種輸入，線上與離線評分結果一致。offline 逐題實際建立六段式 DOM，390/390 均依序為「公式卡、解題步驟、驗算、快解提示、失分警報、官方依據」；production client artifact 亦包含相同六段契約。
- 3 stages × 9 domain states × 5 problem-type states 共 135 組均由獨立 eligibility predicate 比對 online/offline pool、summary 及 deterministic draw；零題池一律 disabled／draw 0，非零題池不超報 10 題且不抽入池外 ID。
- 學科維持 1,328/1,328 `full-v2`、0 incomplete、ID 唯一；正式 80 題維持 60 單選＋20 複選，另以 2 個極端 RNG 與 32 個 seeded RNG 驗證 `gradable:false`、`excluded-*`、`pending-2026` 皆不外洩。
- 本地驗收：`npm test` 325/325、lint、strict gap、Sites artifact、offline rebuild、24-test online/offline focused gate 與 diff hygiene 均通過。手機契約以 production/offline artifact 驗證原生 `<details>`、單欄 `<680px`、44px controls、`content-visibility` 與 overflow guards；本輪不執行 preview 或 deploy。

**Task 5 review-fix ledger（Round 1，2026-08-22）：**

- 新增 self-contained `buildSkillSolutionModel()`，online `SkillSolutionPanel` 與 offline single-file runtime 均只從同一 render model 取得六段順序與 learner-visible 欄位；390 題的 online/offline model JSON 完全一致。
- release gate 以獨立 presentation oracle 逐題鎖定六段 key／heading 順序、公式標題／式子／變數／單位／答案、步驟、驗算三欄、快解提示、失分警報與官方 title／URL／locator。section swap、錯欄綁定、漏答案、漏 locator、漏整段 mutation 均確實失敗，不再只掃描 bundle token。
- 獨立 corpus oracle 額外鎖定 learner-visible `formulaCard` 與 prompt 顯示值、34 公式各自的精確官方 locator，以及 definition／question／formulaCard 的 precision／tolerance。review 指定的 `formulaCard.variables.flowM3Min = 999`、FR 改用 SR locator、`tolerance = 999` 三項 mutation 均回傳 errors，不依賴舊 schema validator。
- 修正後 fresh 驗收：lint、`npm test` 327/327、strict gap 1328/1328、Sites artifact、offline rebuild、22-test focused online/offline gate 與 diff hygiene 全數通過。
- Controller preview／實機裝置與 deploy gate 仍維持未完成；本修正輪不執行 preview 或 deploy。

- [ ] **Controller release gate: preview／實機裝置流程**：於可連線 browser 展開學科單選、複選、修法題及術科四題型全部解析，確認 console、focus、touch 與實測水平 overflow。
- [ ] **Controller release gate: deploy**：preview 驗收後由 controller 決定並執行發佈；Task 5 implementer 不 deploy。
