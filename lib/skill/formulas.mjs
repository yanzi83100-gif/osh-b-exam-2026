import {
  sourceRefForExposureNoiseHeatDomain,
  sourceRefForOccupationalInjuryFormula,
  sourceRefsForVentilationRiskConcentrationFormula,
} from "./source-registry.mjs";

const MILLION = 1_000_000;

function definition({
  key,
  domain = "occupational-injury-statistics",
  title,
  expression,
  variableUnits,
  variableLabels,
  resultUnit,
  problemType,
  check,
  quickTip,
  lossWarning,
  calculate,
  validateResult,
  verify,
  buildPrompt,
  sourceRefs,
  validateVariables,
}) {
  return Object.freeze({
    key,
    domain,
    title,
    expression,
    variableUnits: Object.freeze({ ...variableUnits }),
    variableLabels: Object.freeze({ ...variableLabels }),
    resultUnit,
    problemType,
    precision: 2,
    tolerance: 0.005,
    sourceRefs: Object.freeze(sourceRefs ?? [sourceRefForOccupationalInjuryFormula(key)]),
    check,
    quickTip,
    lossWarning,
    calculate,
    validateResult,
    verify,
    buildPrompt,
    validateVariables,
  });
}

const occupationalInjuryFormulaDefinitions = Object.freeze({
  fr: definition({
    key: "fr",
    title: "失能傷害頻率 FR",
    expression: "FR＝失能傷害次數×1,000,000÷總經歷工時",
    variableUnits: { injuries: "人次", hours: "小時" },
    variableLabels: { injuries: "失能傷害次數", hours: "總經歷工時" },
    resultUnit: "",
    problemType: "direct-substitution",
    check: "先確認分子是人次、分母是工時。",
    quickTip: "先約分總經歷工時與 1,000,000，再乘傷害次數。",
    lossWarning: "分子必須用傷害人次，且不可漏乘 1,000,000。",
    calculate: ({ injuries, hours }) => injuries * MILLION / hours,
    verify: ({ injuries, hours }, answer) => {
      const raw = injuries * MILLION / hours;
      return {
        method: "正向重算與四捨五入檢查",
        detail: `正向重算（未四捨五入）：${displayVariable(injuries, "injuries")}×1,000,000÷${displayVariable(hours, "hours")}＝${display6(raw)}；最後取2位為${display2(raw)}，與標準答案${display2(answer)}一致；四捨五入誤差＝${display6(Math.abs(answer - raw))}。`,
        result: "四捨五入一致",
      };
    },
    buildPrompt: ({ injuries, hours }) => `某事業單位失能傷害次數為${displayVariable(injuries, "injuries")}人次，總經歷工時為${displayVariable(hours, "hours")}小時。求失能傷害頻率 FR（取至小數點後2位）。`,
  }),
  sr: definition({
    key: "sr",
    title: "失能傷害嚴重率 SR",
    expression: "SR＝總損失工作日數×1,000,000÷總經歷工時",
    variableUnits: { lostDays: "日", hours: "小時" },
    variableLabels: { lostDays: "總損失工作日數", hours: "總經歷工時" },
    resultUnit: "",
    problemType: "direct-substitution",
    check: "分子改為損失日數，倍率仍為一百萬。",
    quickTip: "先約分總經歷工時與 1,000,000，再乘損失日數。",
    lossWarning: "FR 與 SR 的分母相同，但 SR 的分子是損失工作日數。",
    calculate: ({ lostDays, hours }) => lostDays * MILLION / hours,
    verify: ({ lostDays, hours }, answer) => {
      const raw = lostDays * MILLION / hours;
      return {
        method: "正向重算與四捨五入檢查",
        detail: `正向重算（未四捨五入）：${displayVariable(lostDays, "lostDays")}×1,000,000÷${displayVariable(hours, "hours")}＝${display6(raw)}；最後取2位為${display2(raw)}，與標準答案${display2(answer)}一致；四捨五入誤差＝${display6(Math.abs(answer - raw))}。`,
        result: "四捨五入一致",
      };
    },
    buildPrompt: ({ lostDays, hours }) => `某事業單位總損失工作日數為${displayVariable(lostDays, "lostDays")}日，總經歷工時為${displayVariable(hours, "hours")}小時。求失能傷害嚴重率 SR（取至小數點後2位）。`,
  }),
  index: definition({
    key: "index",
    title: "總合傷害指數",
    expression: "指數＝√(FR×SR÷1,000)",
    variableUnits: { fr: "", sr: "" },
    variableLabels: { fr: "失能傷害頻率 FR", sr: "失能傷害嚴重率 SR" },
    resultUnit: "",
    problemType: "cross-formula-integration",
    check: "先乘、再除1,000、最後開根號。",
    quickTip: "根號最後才按，先完整算出 FR×SR÷1,000。",
    lossWarning: "不可漏除 1,000，也不可只對 SR 或 FR 開根號。",
    calculate: ({ fr, sr }) => Math.sqrt(fr * sr / 1_000),
    verify: ({ fr, sr }) => {
      const rawIndex = Math.sqrt(fr * sr / 1_000);
      const displayedIndex = roundFormulaValue(rawIndex, 6);
      return {
        method: "反算與合理範圍",
        detail: `保留六位中間值 ${display6(displayedIndex)} 反算：${display6(displayedIndex)}²×1,000＝${display2(displayedIndex ** 2 * 1_000)}；題給 FR ${displayVariable(fr, "fr")}×SR ${displayVariable(sr, "sr")}＝${display2(fr * sr)}，兩者一致且指數非負。`,
        result: "一致",
      };
    },
    buildPrompt: ({ fr, sr }) => `已知 FR＝${displayVariable(fr, "fr")}、SR＝${displayVariable(sr, "sr")}，求總合傷害指數（取至小數點後2位）。`,
  }),
  "fr-reverse": definition({
    key: "fr-reverse",
    title: "FR 反求傷害次數",
    expression: "次數＝FR×總經歷工時÷1,000,000",
    variableUnits: { fr: "", hours: "小時" },
    variableLabels: { fr: "失能傷害頻率 FR", hours: "總經歷工時" },
    resultUnit: "人次",
    problemType: "reverse-unknown",
    check: "人次應為整數；算完須做量綱與合理性檢查。",
    quickTip: "把原式兩邊同乘工時，再除以 1,000,000。",
    lossWarning: "反求時倍率移到分母，不可再乘一次 1,000,000。",
    calculate: ({ fr, hours }) => fr * hours / MILLION,
    validateResult: (value) => {
      if (!isNearlyInteger(value)) throw new RangeError("fr-reverse 傷害次數必須為整數");
    },
    verify: ({ fr, hours }, answer) => ({
      method: "代回原式與整數檢查",
      detail: `代回原式：${display2(answer)}×1,000,000÷${displayVariable(hours, "hours")}＝${displayVariable(answer * MILLION / hours, "fr")}，與題給 FR ${displayVariable(fr, "fr")} 一致；傷害次數 ${display2(answer)} 人次為非負整數。`,
      result: "一致",
    }),
    buildPrompt: ({ fr, hours }) => `某事業單位 FR＝${displayVariable(fr, "fr")}，總經歷工時為${displayVariable(hours, "hours")}小時。反求失能傷害次數。`,
  }),
  "sr-reverse": definition({
    key: "sr-reverse",
    title: "SR 反求損失日數",
    expression: "日數＝SR×總經歷工時÷1,000,000",
    variableUnits: { sr: "", hours: "小時" },
    variableLabels: { sr: "失能傷害嚴重率 SR", hours: "總經歷工時" },
    resultUnit: "日",
    problemType: "reverse-unknown",
    check: "日數應回到題目給定精度，不可誤除1,000。",
    quickTip: "把原式兩邊同乘工時，再除以 1,000,000。",
    lossWarning: "總合傷害指數才除以 1,000；SR 反求應除以 1,000,000。",
    calculate: ({ sr, hours }) => sr * hours / MILLION,
    verify: ({ sr, hours }, answer) => {
      const rawDays = sr * hours / MILLION;
      const recomputedSr = rawDays * MILLION / hours;
      const difference = Math.abs(recomputedSr - sr);
      return {
        method: "未四捨五入值代回與容許誤差檢查",
        detail: `未四捨五入日數：${displayVariable(sr, "sr")}×${displayVariable(hours, "hours")}÷1,000,000＝${display6(rawDays)}；以未四捨五入日數正向代回 SR＝${display6(recomputedSr)}，與題給 SR ${displayVariable(sr, "sr")} 的差值＝${display6(difference)}，小於或等於顯示容許誤差${display6(0.005)}；日數最後取2位為${display2(answer)}且為非負值。`,
        result: "差值在容許誤差內",
        metrics: {
          rawResult: rawDays,
          roundedResult: answer,
          recomputedRate: recomputedSr,
          difference,
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ sr, hours }) => `某事業單位 SR＝${displayVariable(sr, "sr")}，總經歷工時為${displayVariable(hours, "hours")}小時。反求總損失工作日數。`,
  }),
});

const mixedExposureSource = sourceRefForExposureNoiseHeatDomain("mixed-exposure");
const noiseDoseSource = sourceRefForExposureNoiseHeatDomain("noise-dose");
const wbgtSource = sourceRefForExposureNoiseHeatDomain("wbgt");

function requirePositive(variables, keys, formulaKey) {
  for (const key of keys) {
    if (variables[key] <= 0) throw new RangeError(`${formulaKey}.${key} 必須大於 0`);
  }
}

function exposureDefinition(options) {
  return definition({
    domain: "mixed-exposure",
    resultUnit: "",
    check: "先確認各濃度與其容許濃度成對且單位一致，再將各比值相加；只有總和大於1才超標。",
    quickTip: "逐項先算 Ci÷Ti，最後相加並與1比較。",
    lossWarning: "法規判讀是總和大於1才超出；總和恰等於1不可誤判為超出。",
    sourceRefs: [mixedExposureSource],
    ...options,
  });
}

function noiseDefinition(options) {
  return definition({
    domain: "noise-dose",
    resultUnit: "%",
    check: "暴露時間與該音壓級的容許暴露時間須使用相同時間單位。",
    quickTip: "每段先算實際時間÷容許時間，再把總和乘100%。",
    lossWarning: "不可把分貝數代入時間欄，也不可漏乘100%。",
    sourceRefs: [noiseDoseSource],
    ...options,
  });
}

function wbgtDefinition(options) {
  return definition({
    domain: "wbgt",
    resultUnit: "°C",
    check: "先依是否戶外有日曬選公式；各溫度與WBGT均使用攝氏。",
    quickTip: "無日曬只有0.7濕球與0.3黑球；有日曬再加入0.1乾球。",
    lossWarning: "日曬分流選錯會連帶用錯係數；中間值不可先四捨五入。",
    sourceRefs: [wbgtSource],
    ...options,
  });
}

const exposureNoiseHeatFormulaDefinitions = Object.freeze({
  "mixed-exposure-ratio": exposureDefinition({
    key: "mixed-exposure-ratio",
    title: "二種有害物相加效應比值",
    expression: "總比值＝C₁÷T₁＋C₂÷T₂",
    variableUnits: { concentration1: "ppm", limit1: "ppm", concentration2: "ppm", limit2: "ppm" },
    variableLabels: { concentration1: "第一種實測濃度C₁", limit1: "第一種容許濃度T₁", concentration2: "第二種實測濃度C₂", limit2: "第二種容許濃度T₂" },
    problemType: "direct-substitution",
    calculate: ({ concentration1, limit1, concentration2, limit2 }) => concentration1 / limit1 + concentration2 / limit2,
    validateVariables: (variables) => requirePositive(variables, ["limit1", "limit2"], "mixed-exposure-ratio"),
    verify: (variables) => mixedExposureVerification(variables.concentration1 / variables.limit1 + variables.concentration2 / variables.limit2),
    buildPrompt: ({ concentration1, limit1, concentration2, limit2 }) => `兩種有害物經確認相互間效應屬相加效應，C₁＝${displayVariable(concentration1, "concentration1")}、T₁＝${displayVariable(limit1, "limit1")}，C₂＝${displayVariable(concentration2, "concentration2")}、T₂＝${displayVariable(limit2, "limit2")}（各組濃度單位一致）。求Σ(Ci/Ti)（取至小數點後2位），並依總和大於1判定是否超出容許濃度。`,
  }),
  "mixed-exposure-percent": exposureDefinition({
    key: "mixed-exposure-percent",
    title: "容許濃度百分比換算相加比值",
    expression: "總比值＝第一種容許濃度百分比÷100＋第二種容許濃度百分比÷100",
    variableUnits: { percentOfLimit1: "%", percentOfLimit2: "%" },
    variableLabels: { percentOfLimit1: "第一種濃度占容許濃度", percentOfLimit2: "第二種濃度占容許濃度" },
    problemType: "unit-conversion",
    calculate: ({ percentOfLimit1, percentOfLimit2 }) => (percentOfLimit1 + percentOfLimit2) / 100,
    verify: ({ percentOfLimit1, percentOfLimit2 }) => mixedExposureVerification((percentOfLimit1 + percentOfLimit2) / 100),
    buildPrompt: ({ percentOfLimit1, percentOfLimit2 }) => `兩種具相加效應的有害物，實測濃度分別為各自容許濃度的${displayVariable(percentOfLimit1, "percentOfLimit1")}%與${displayVariable(percentOfLimit2, "percentOfLimit2")}%；先將百分比換成比值，求Σ(Ci/Ti)（取至小數點後2位）。`,
  }),
  "mixed-exposure-reverse": exposureDefinition({
    key: "mixed-exposure-reverse",
    title: "相加效應反求第二種濃度",
    expression: "C₂＝(目標總比值－C₁÷T₁)×T₂",
    variableUnits: { targetRatio: "", concentration1: "ppm", limit1: "ppm", limit2: "ppm" },
    variableLabels: { targetRatio: "目標總比值", concentration1: "第一種實測濃度C₁", limit1: "第一種容許濃度T₁", limit2: "第二種容許濃度T₂" },
    problemType: "reverse-unknown",
    resultUnit: "ppm",
    calculate: ({ targetRatio, concentration1, limit1, limit2 }) => (targetRatio - concentration1 / limit1) * limit2,
    validateVariables: (variables) => {
      requirePositive(variables, ["limit1", "limit2"], "mixed-exposure-reverse");
      if (variables.targetRatio < variables.concentration1 / variables.limit1) {
        throw new RangeError("mixed-exposure-reverse 目標比值不得小於既有第一項比值");
      }
    },
    verify: ({ targetRatio, concentration1, limit1, limit2 }, answer) => ({
      method: "代回相加效應式",
      detail: `代回：${displayVariable(concentration1, "concentration1")}÷${displayVariable(limit1, "limit1")}＋${display2(answer)}÷${displayVariable(limit2, "limit2")}＝${display6(concentration1 / limit1 + answer / limit2)}，與目標${displayVariable(targetRatio, "targetRatio")}一致。`,
      result: "代回一致",
    }),
    buildPrompt: ({ targetRatio, concentration1, limit1, limit2 }) => `兩種有害物屬相加效應，目標Σ(Ci/Ti)＝${displayVariable(targetRatio, "targetRatio")}；已知C₁＝${displayVariable(concentration1, "concentration1")}、T₁＝${displayVariable(limit1, "limit1")}、T₂＝${displayVariable(limit2, "limit2")}（各組濃度單位一致）。反求C₂（取至小數點後2位）。`,
  }),
  "mixed-exposure-integrated": exposureDefinition({
    key: "mixed-exposure-integrated",
    title: "濃度比值與百分比跨式整合",
    expression: "總比值＝C₁÷T₁＋第二種百分比÷100＋第三種百分比÷100",
    variableUnits: { concentration1: "ppm", limit1: "ppm", percentOfLimit2: "%", percentOfLimit3: "%" },
    variableLabels: { concentration1: "第一種實測濃度C₁", limit1: "第一種容許濃度T₁", percentOfLimit2: "第二種濃度占容許濃度", percentOfLimit3: "第三種濃度占容許濃度" },
    problemType: "cross-formula-integration",
    calculate: ({ concentration1, limit1, percentOfLimit2, percentOfLimit3 }) => concentration1 / limit1 + percentOfLimit2 / 100 + percentOfLimit3 / 100,
    validateVariables: (variables) => requirePositive(variables, ["limit1"], "mixed-exposure-integrated"),
    verify: ({ concentration1, limit1, percentOfLimit2, percentOfLimit3 }) => mixedExposureVerification(concentration1 / limit1 + percentOfLimit2 / 100 + percentOfLimit3 / 100),
    buildPrompt: ({ concentration1, limit1, percentOfLimit2, percentOfLimit3 }) => `三種有害物經確認相互間效應屬相加效應；第一種C₁＝${displayVariable(concentration1, "concentration1")} ppm、T₁＝${displayVariable(limit1, "limit1")} ppm，第二、三種實測濃度分別為各自容許濃度的${displayVariable(percentOfLimit2, "percentOfLimit2")}%與${displayVariable(percentOfLimit3, "percentOfLimit3")}%；先換算百分比，再與C₁/T₁整合求Σ(Ci/Ti)（取至小數點後2位）。`,
  }),
  "noise-dose-ratio": noiseDefinition({
    key: "noise-dose-ratio",
    title: "單一音壓級噪音暴露劑量",
    expression: "暴露劑量(%)＝實際暴露時間÷該音壓級容許暴露時間×100%",
    variableUnits: { actualHours: "小時", allowableHours: "小時" },
    variableLabels: { actualHours: "實際暴露時間", allowableHours: "容許暴露時間" },
    problemType: "direct-substitution",
    calculate: ({ actualHours, allowableHours }) => actualHours / allowableHours * 100,
    validateVariables: (variables) => requirePositive(variables, ["allowableHours"], "noise-dose-ratio"),
    verify: ({ actualHours, allowableHours }) => noiseDoseVerification(actualHours / allowableHours * 100),
    buildPrompt: ({ actualHours, allowableHours }) => `勞工工作場所因機械設備所發生之連續性或間歇性噪音，實際暴露時間為${displayVariable(actualHours, "actualHours")}小時，該音壓級對應容許暴露時間為${displayVariable(allowableHours, "allowableHours")}小時。求暴露劑量百分比（取至小數點後2位）。`,
  }),
  "noise-dose-minutes": noiseDefinition({
    key: "noise-dose-minutes",
    title: "噪音分鐘換小時劑量",
    expression: "暴露劑量(%)＝實際分鐘÷(容許小時×60)×100%",
    variableUnits: { actualMinutes: "分鐘", allowableHours: "小時" },
    variableLabels: { actualMinutes: "實際暴露時間", allowableHours: "容許暴露時間" },
    problemType: "unit-conversion",
    calculate: ({ actualMinutes, allowableHours }) => actualMinutes / (allowableHours * 60) * 100,
    validateVariables: (variables) => requirePositive(variables, ["allowableHours"], "noise-dose-minutes"),
    verify: ({ actualMinutes, allowableHours }) => noiseDoseVerification(actualMinutes / (allowableHours * 60) * 100),
    buildPrompt: ({ actualMinutes, allowableHours }) => `勞工工作場所因機械設備所發生之連續性或間歇性噪音，實際暴露${displayVariable(actualMinutes, "actualMinutes")}分鐘，該音壓級容許暴露${displayVariable(allowableHours, "allowableHours")}小時。先統一時間單位，再求暴露劑量百分比（取至小數點後2位）。`,
  }),
  "noise-dose-reverse": noiseDefinition({
    key: "noise-dose-reverse",
    title: "依目標噪音劑量反求暴露時間",
    expression: "實際暴露時間＝目標劑量(%)÷100×容許暴露時間",
    variableUnits: { targetDosePercent: "%", allowableHours: "小時" },
    variableLabels: { targetDosePercent: "目標暴露劑量", allowableHours: "容許暴露時間" },
    problemType: "reverse-unknown",
    resultUnit: "小時",
    calculate: ({ targetDosePercent, allowableHours }) => targetDosePercent / 100 * allowableHours,
    validateVariables: (variables) => requirePositive(variables, ["allowableHours"], "noise-dose-reverse"),
    verify: ({ targetDosePercent, allowableHours }, answer) => {
      const rawResult = targetDosePercent / 100 * allowableHours;
      const recomputedDose = rawResult / allowableHours * 100;
      const roundingDifference = Math.abs(answer - rawResult);
      return {
        method: "未四捨五入值代回與捨入差值檢查",
        detail: `未四捨五入暴露時間＝${display6(rawResult)}小時；以未四捨五入值代回：${display6(rawResult)}÷${displayVariable(allowableHours, "allowableHours")}×100%＝${display6(recomputedDose)}%，與目標${displayVariable(targetDosePercent, "targetDosePercent")}%一致；最後取2位為${display2(answer)}小時，捨入差值＝${display6(roundingDifference)}小時。`,
        result: "原始值代回一致且捨入差值在容許範圍內",
        metrics: { rawResult, roundedResult: answer, recomputedDose, roundingDifference, tolerance: 0.005 },
      };
    },
    buildPrompt: ({ targetDosePercent, allowableHours }) => `勞工工作場所因機械設備所發生之連續性或間歇性噪音，該音壓級的工作日容許暴露時間為${displayVariable(allowableHours, "allowableHours")}小時；若目標暴露劑量為${displayVariable(targetDosePercent, "targetDosePercent")}%，反求實際暴露時間（小時，取至小數點後2位）。`,
  }),
  "noise-dose-integrated": noiseDefinition({
    key: "noise-dose-integrated",
    title: "兩音壓級5分貝交換率整合劑量",
    expression: "T＝8×2^((90－L)÷5)；總劑量(%)＝(t₁÷T₁＋t₂÷T₂)×100%",
    variableUnits: { level1Db: "dBA", actual1Hours: "小時", level2Db: "dBA", actual2Hours: "小時" },
    variableLabels: { level1Db: "第一段音壓級", actual1Hours: "第一段實際時間", level2Db: "第二段音壓級", actual2Hours: "第二段實際時間" },
    problemType: "cross-formula-integration",
    calculate: ({ level1Db, actual1Hours, level2Db, actual2Hours }) => (actual1Hours / allowableNoiseHours(level1Db) + actual2Hours / allowableNoiseHours(level2Db)) * 100,
    validateVariables: ({ level1Db, level2Db }) => {
      validateNoiseLevel(level1Db, "level1Db");
      validateNoiseLevel(level2Db, "level2Db");
    },
    verify: ({ level1Db, actual1Hours, level2Db, actual2Hours }) => noiseDoseVerification((actual1Hours / allowableNoiseHours(level1Db) + actual2Hours / allowableNoiseHours(level2Db)) * 100),
    buildPrompt: ({ level1Db, actual1Hours, level2Db, actual2Hours }) => `勞工工作場所因機械設備所發生之連續性或間歇性噪音，依第300條5分貝交換率，先暴露${displayVariable(level1Db, "level1Db")} dBA共${displayVariable(actual1Hours, "actual1Hours")}小時，再暴露${displayVariable(level2Db, "level2Db")} dBA共${displayVariable(actual2Hours, "actual2Hours")}小時。先求各音壓級容許時間，再求總劑量百分比（取至小數點後2位）。`,
  }),
  "wbgt-no-solar": wbgtDefinition({
    key: "wbgt-no-solar",
    title: "戶內或戶外無日曬WBGT",
    expression: "WBGT＝0.7×自然濕球溫度＋0.3×黑球溫度",
    variableUnits: { naturalWetBulbC: "°C", globeC: "°C" },
    variableLabels: { naturalWetBulbC: "自然濕球溫度", globeC: "黑球溫度" },
    problemType: "direct-substitution",
    calculate: ({ naturalWetBulbC, globeC }) => 0.7 * naturalWetBulbC + 0.3 * globeC,
    verify: ({ naturalWetBulbC, globeC }) => wbgtVerification(0.7 * naturalWetBulbC + 0.3 * globeC, "0.7＋0.3＝1"),
    buildPrompt: ({ naturalWetBulbC, globeC }) => `高溫作業屬戶內或戶外無日曬情形，自然濕球溫度為${displayVariable(naturalWetBulbC, "naturalWetBulbC")}°C、黑球溫度為${displayVariable(globeC, "globeC")}°C。求WBGT（取至小數點後2位）。`,
  }),
  "wbgt-solar": wbgtDefinition({
    key: "wbgt-solar",
    title: "戶外有日曬WBGT",
    expression: "WBGT＝0.7×自然濕球溫度＋0.2×黑球溫度＋0.1×乾球溫度",
    variableUnits: { naturalWetBulbC: "°C", globeC: "°C", dryBulbC: "°C" },
    variableLabels: { naturalWetBulbC: "自然濕球溫度", globeC: "黑球溫度", dryBulbC: "乾球溫度" },
    problemType: "direct-substitution",
    calculate: ({ naturalWetBulbC, globeC, dryBulbC }) => 0.7 * naturalWetBulbC + 0.2 * globeC + 0.1 * dryBulbC,
    verify: ({ naturalWetBulbC, globeC, dryBulbC }) => wbgtVerification(0.7 * naturalWetBulbC + 0.2 * globeC + 0.1 * dryBulbC, "0.7＋0.2＋0.1＝1"),
    buildPrompt: ({ naturalWetBulbC, globeC, dryBulbC }) => `高溫作業屬戶外有日曬情形，自然濕球溫度為${displayVariable(naturalWetBulbC, "naturalWetBulbC")}°C、黑球溫度為${displayVariable(globeC, "globeC")}°C、乾球溫度為${displayVariable(dryBulbC, "dryBulbC")}°C。求WBGT（取至小數點後2位）。`,
  }),
  "wbgt-reverse-wet-bulb": wbgtDefinition({
    key: "wbgt-reverse-wet-bulb",
    title: "無日曬WBGT反求自然濕球溫度",
    expression: "自然濕球溫度＝(WBGT－0.3×黑球溫度)÷0.7",
    variableUnits: { wbgtC: "°C", globeC: "°C" },
    variableLabels: { wbgtC: "WBGT", globeC: "黑球溫度" },
    problemType: "reverse-unknown",
    calculate: ({ wbgtC, globeC }) => (wbgtC - 0.3 * globeC) / 0.7,
    validateVariables: ({ wbgtC, globeC }) => {
      if (wbgtC < 0.3 * globeC) throw new RangeError("wbgt-reverse-wet-bulb 題值會反求負溫度");
    },
    verify: ({ wbgtC, globeC }, answer) => ({
      method: "代回無日曬公式",
      detail: `代回：0.7×${display2(answer)}＋0.3×${displayVariable(globeC, "globeC")}＝${display2(0.7 * answer + 0.3 * globeC)}°C，與題給WBGT ${displayVariable(wbgtC, "wbgtC")}°C一致。`,
      result: "代回一致",
    }),
    buildPrompt: ({ wbgtC, globeC }) => `高溫作業屬戶內或戶外無日曬情形，WBGT為${displayVariable(wbgtC, "wbgtC")}°C、黑球溫度為${displayVariable(globeC, "globeC")}°C。反求自然濕球溫度（取至小數點後2位）。`,
  }),
  "wbgt-time-weighted": wbgtDefinition({
    key: "wbgt-time-weighted",
    title: "日曬分流與時量平均WBGT整合",
    expression: "WBGT_TWA＝Σ(WBGTᵢ×tᵢ)÷Σtᵢ；小時先×60換成分鐘",
    variableUnits: { noSolarWetBulbC: "°C", noSolarGlobeC: "°C", noSolarMinutes: "分鐘", solarWetBulbC: "°C", solarGlobeC: "°C", solarDryBulbC: "°C", solarHours: "小時" },
    variableLabels: { noSolarWetBulbC: "無日曬自然濕球", noSolarGlobeC: "無日曬黑球", noSolarMinutes: "無日曬時間", solarWetBulbC: "有日曬自然濕球", solarGlobeC: "有日曬黑球", solarDryBulbC: "有日曬乾球", solarHours: "有日曬時間" },
    problemType: "cross-formula-integration",
    calculate: calculateTimeWeightedWbgt,
    validateVariables: ({ noSolarMinutes, solarHours }) => {
      if (noSolarMinutes + solarHours * 60 <= 0) throw new RangeError("wbgt-time-weighted 總暴露時間必須大於 0");
    },
    verify: (variables) => wbgtVerification(calculateTimeWeightedWbgt(variables), "兩段時間已統一為分鐘"),
    buildPrompt: ({ noSolarWetBulbC, noSolarGlobeC, noSolarMinutes, solarWetBulbC, solarGlobeC, solarDryBulbC, solarHours }) => `高溫作業勞工先在戶內或戶外無日曬處${displayVariable(noSolarMinutes, "noSolarMinutes")}分鐘（自然濕球${displayVariable(noSolarWetBulbC, "noSolarWetBulbC")}°C、黑球${displayVariable(noSolarGlobeC, "noSolarGlobeC")}°C），再於戶外有日曬處${displayVariable(solarHours, "solarHours")}小時（自然濕球${displayVariable(solarWetBulbC, "solarWetBulbC")}°C、黑球${displayVariable(solarGlobeC, "solarGlobeC")}°C、乾球${displayVariable(solarDryBulbC, "solarDryBulbC")}°C）。先將小時換成分鐘，求時量平均WBGT（取至小數點後2位）。`,
  }),
  "wbgt-integrated": wbgtDefinition({
    key: "wbgt-integrated",
    title: "兩段WBGT時間單位換算",
    expression: "時量平均WBGT＝(WBGT₁×分鐘₁＋WBGT₂×小時₂×60)÷(分鐘₁＋小時₂×60)",
    variableUnits: { wbgt1C: "°C", time1Minutes: "分鐘", wbgt2C: "°C", time2Hours: "小時" },
    variableLabels: { wbgt1C: "第一段WBGT", time1Minutes: "第一段時間", wbgt2C: "第二段WBGT", time2Hours: "第二段時間" },
    problemType: "unit-conversion",
    calculate: ({ wbgt1C, time1Minutes, wbgt2C, time2Hours }) => (wbgt1C * time1Minutes + wbgt2C * time2Hours * 60) / (time1Minutes + time2Hours * 60),
    validateVariables: ({ time1Minutes, time2Hours }) => {
      if (time1Minutes + time2Hours * 60 <= 0) throw new RangeError("wbgt-integrated 總暴露時間必須大於 0");
    },
    verify: ({ wbgt1C, time1Minutes, wbgt2C, time2Hours }) => wbgtTimeConversionVerification(
      (wbgt1C * time1Minutes + wbgt2C * time2Hours * 60) / (time1Minutes + time2Hours * 60),
      time2Hours,
    ),
    buildPrompt: ({ wbgt1C, time1Minutes, wbgt2C, time2Hours }) => `高溫作業同一評估時段內，兩段作業的WBGT與時間分別為${displayVariable(wbgt1C, "wbgt1C")}°C、${displayVariable(time1Minutes, "time1Minutes")}分鐘，以及${displayVariable(wbgt2C, "wbgt2C")}°C、${displayVariable(time2Hours, "time2Hours")}小時。先統一時間單位，再求時量平均WBGT（取至小數點後2位）。`,
  }),
});

function ventilationDefinition(options) {
  return definition({
    domain: "dilution-ventilation",
    check: "先統一風量時間基準，再以換氣流量與空間體積計算換氣次數或反求未知量。",
    quickTip: "m³/s轉m³/min乘60；計算每小時換氣次數時再乘60。",
    lossWarning: "m³/s與m³/min不可直接混用，空間體積與時間不得為零。",
    ...options,
  });
}

function localExhaustDefinition(options) {
  return definition({
    domain: "local-exhaust",
    check: "先依截面形狀求面積A並統一為m²，再用Q＝V×A。",
    quickTip: "矩形面積是寬×高；圓形面積是πd²÷4。",
    lossWarning: "公分、毫米須先換成公尺；圓管不可把直徑直接當面積。",
    ...options,
  });
}

function riskDefinition(options) {
  return definition({
    domain: "risk-matrix",
    resultUnit: "分",
    check: "本題只依題示公司自訂5×5乘積示例尺度計算，不外推為全國唯一法定矩陣。",
    quickTip: "先分別圈出可能性L與嚴重度S，再算R＝L×S並依題示門檻比較。",
    lossWarning: "L、S只能用題示1至5整數；官方指引允許事業單位依需求調整方法與尺度。",
    ...options,
  });
}

function concentrationDefinition(options) {
  return definition({
    domain: "concentration-conversion",
    check: "先辨識體積百分比、ppm或mg/m³；涉及氣體質量濃度時須同時核對分子量與溫壓假設。",
    quickTip: "1%＝10,000 ppm；25°C、1 atm時mg/m³＝ppm×MW÷24.45。",
    lossWarning: "百分比與ppm相差10,000倍；24.45只適用題示25°C、1 atm條件。",
    ...options,
  });
}

function validateRiskRating(value, key, formulaKey) {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new RangeError(`${formulaKey}.${key} 必須為1 至 5 的整數`);
  }
}

function validateStandardGasConditions({ molecularWeight, temperatureC, pressureAtm }, formulaKey) {
  requirePositive({ molecularWeight }, ["molecularWeight"], formulaKey);
  if (temperatureC !== 25 || pressureAtm !== 1) {
    throw new RangeError(`${formulaKey} 的24.45換算僅適用25°C與1 atm`);
  }
}

function validatePercentVv(percentVv, formulaKey) {
  if (percentVv > 100) {
    throw new RangeError(`${formulaKey}.percentVv 不得大於 100`);
  }
}

function validatePpm(ppm, formulaKey) {
  if (ppm > 1_000_000) {
    throw new RangeError(`${formulaKey}.ppm 不得大於 1,000,000`);
  }
}

function riskScalePrompt(body) {
  return `本題採公司自訂5×5乘積示例矩陣（L、S各1至5，R＝L×S；1-4低、5-9中、10-16高、17-25重大），這不是法定唯一尺度。${body}`;
}

function riskTier(score) {
  if (score >= 17) return "重大";
  if (score >= 10) return "高";
  if (score >= 5) return "中";
  return "低";
}

const ventilationRiskConcentrationFormulaDefinitions = Object.freeze({
  "ventilation-ach": ventilationDefinition({
    key: "ventilation-ach",
    title: "每小時換氣次數",
    expression: "ACH＝風量Q(m³/min)×60÷空間體積V(m³)",
    variableUnits: { flowM3Min: "m³/min", roomVolumeM3: "m³" },
    variableLabels: { flowM3Min: "換氣風量Q", roomVolumeM3: "空間體積V" },
    resultUnit: "次/小時",
    problemType: "direct-substitution",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("ventilation-ach"),
    calculate: ({ flowM3Min, roomVolumeM3 }) => flowM3Min * 60 / roomVolumeM3,
    validateVariables: (variables) => requirePositive(variables, ["roomVolumeM3"], "ventilation-ach"),
    verify: ({ flowM3Min, roomVolumeM3 }) => {
      const rawAch = flowM3Min * 60 / roomVolumeM3;
      const recomputedFlowM3Min = rawAch * roomVolumeM3 / 60;
      return {
        method: "由ACH反算原風量",
        detail: `ACH＝${displayVariable(flowM3Min, "flowM3Min")}×60÷${displayVariable(roomVolumeM3, "roomVolumeM3")}＝${display6(rawAch)}次/小時；反算Q＝${display6(rawAch)}×${displayVariable(roomVolumeM3, "roomVolumeM3")}÷60＝${display6(recomputedFlowM3Min)}m³/min，與題給風量一致。`,
        result: "ACH反算風量一致",
        metrics: {
          rawAch,
          recomputedFlowM3Min,
          flowDifference: Math.abs(recomputedFlowM3Min - flowM3Min),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ flowM3Min, roomVolumeM3 }) => `某空間體積為${displayVariable(roomVolumeM3, "roomVolumeM3")}m³，換氣風量為${displayVariable(flowM3Min, "flowM3Min")}m³/min。求每小時換氣次數ACH（取至小數點後2位）。`,
  }),
  "ventilation-ach-m3s": ventilationDefinition({
    key: "ventilation-ach-m3s",
    title: "m³/s風量換算每小時換氣次數",
    expression: "Q(m³/s)×60＝Q(m³/min)；ACH＝Q(m³/min)×60÷V",
    variableUnits: { flowM3S: "m³/s", roomVolumeM3: "m³" },
    variableLabels: { flowM3S: "換氣風量Q", roomVolumeM3: "空間體積V" },
    resultUnit: "次/小時",
    problemType: "unit-conversion",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("ventilation-ach-m3s"),
    calculate: ({ flowM3S, roomVolumeM3 }) => flowM3S * 3_600 / roomVolumeM3,
    validateVariables: (variables) => requirePositive(variables, ["roomVolumeM3"], "ventilation-ach-m3s"),
    verify: ({ flowM3S, roomVolumeM3 }) => {
      const convertedFlowM3Min = flowM3S * 60;
      const rawAch = flowM3S * 3_600 / roomVolumeM3;
      const recomputedFlowM3S = rawAch * roomVolumeM3 / 3_600;
      return {
        method: "時間單位換算並由ACH反算原風量",
        detail: `${displayVariable(flowM3S, "flowM3S")}×60＝${display6(convertedFlowM3Min)}m³/min；ACH＝${displayVariable(flowM3S, "flowM3S")}×3,600÷${displayVariable(roomVolumeM3, "roomVolumeM3")}＝${display6(rawAch)}次/小時；反算Q＝${display6(rawAch)}×${displayVariable(roomVolumeM3, "roomVolumeM3")}÷3,600＝${display6(recomputedFlowM3S)}m³/s。`,
        result: "m³/s與ACH反算一致",
        metrics: {
          convertedFlowM3Min,
          rawAch,
          recomputedFlowM3S,
          flowDifference: Math.abs(recomputedFlowM3S - flowM3S),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ flowM3S, roomVolumeM3 }) => `某空間體積為${displayVariable(roomVolumeM3, "roomVolumeM3")}m³，換氣風量為${displayVariable(flowM3S, "flowM3S")}m³/s。先換成m³/min，再求每小時換氣次數ACH（取至小數點後2位）。`,
  }),
  "ventilation-volume-reverse": ventilationDefinition({
    key: "ventilation-volume-reverse",
    title: "依風量與ACH反求空間體積",
    expression: "空間體積V＝風量Q(m³/min)×60÷ACH",
    variableUnits: { flowM3Min: "m³/min", ach: "次/小時" },
    variableLabels: { flowM3Min: "換氣風量Q", ach: "每小時換氣次數ACH" },
    resultUnit: "m³",
    problemType: "reverse-unknown",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("ventilation-volume-reverse"),
    calculate: ({ flowM3Min, ach }) => flowM3Min * 60 / ach,
    validateVariables: (variables) => requirePositive(variables, ["ach"], "ventilation-volume-reverse"),
    verify: ({ flowM3Min, ach }, answer) => {
      const rawVolume = flowM3Min * 60 / ach;
      const recomputedAch = flowM3Min * 60 / rawVolume;
      return {
        method: "未四捨五入值代回ACH公式",
        detail: `未四捨五入體積＝${display6(rawVolume)}m³；代回：${displayVariable(flowM3Min, "flowM3Min")}×60÷${display6(rawVolume)}＝${display6(recomputedAch)}次/小時，與題給${displayVariable(ach, "ach")}次/小時一致；最後取2位為${display2(answer)}m³。`,
        result: "原始值代回一致，最後一步捨入",
        metrics: {
          rawVolumeM3: rawVolume,
          recomputedAch,
          achDifference: Math.abs(recomputedAch - ach),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ flowM3Min, ach }) => `某換氣系統風量為${displayVariable(flowM3Min, "flowM3Min")}m³/min，實測每小時換氣${displayVariable(ach, "ach")}次。反求空間體積（m³，取至小數點後2位）。`,
  }),
  "ventilation-integrated": ventilationDefinition({
    key: "ventilation-integrated",
    title: "房間體積、換氣次數與時間整合反求風量",
    expression: "V＝長×寬×高；Q(m³/s)＝目標總換氣次數×V÷(分鐘×60)",
    variableUnits: { targetAirChanges: "次", lengthM: "m", widthM: "m", heightM: "m", durationMinutes: "分鐘" },
    variableLabels: { targetAirChanges: "目標總換氣次數", lengthM: "房間長", widthM: "房間寬", heightM: "房間高", durationMinutes: "完成時間" },
    resultUnit: "m³/s",
    problemType: "cross-formula-integration",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("ventilation-integrated"),
    calculate: ({ targetAirChanges, lengthM, widthM, heightM, durationMinutes }) => targetAirChanges * lengthM * widthM * heightM / (durationMinutes * 60),
    validateVariables: (variables) => requirePositive(variables, ["targetAirChanges", "lengthM", "widthM", "heightM", "durationMinutes"], "ventilation-integrated"),
    verify: ({ targetAirChanges, lengthM, widthM, heightM, durationMinutes }, answer) => {
      const roomVolume = lengthM * widthM * heightM;
      const durationSeconds = durationMinutes * 60;
      const rawFlow = targetAirChanges * roomVolume / durationSeconds;
      const achieved = rawFlow * durationSeconds / roomVolume;
      return {
        method: "風量反算總換氣次數",
        detail: `房間體積＝${display6(roomVolume)}m³；未四捨五入風量＝${display6(rawFlow)}m³/s，代回Q×t÷V＝${display6(rawFlow)}×${displayVariable(durationMinutes, "durationMinutes")}×60÷${display6(roomVolume)}＝${display6(achieved)}次，與目標${displayVariable(targetAirChanges, "targetAirChanges")}次一致；最後取2位為${display2(answer)}m³/s。`,
        result: "原始值代回一致，最後一步捨入",
        metrics: {
          roomVolumeM3: roomVolume,
          durationSeconds,
          rawFlowM3S: rawFlow,
          recomputedAirChanges: achieved,
          airChangeDifference: Math.abs(achieved - targetAirChanges),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ targetAirChanges, lengthM, widthM, heightM, durationMinutes }) => `長${displayVariable(lengthM, "lengthM")}m、寬${displayVariable(widthM, "widthM")}m、高${displayVariable(heightM, "heightM")}m的房間，要求在${displayVariable(durationMinutes, "durationMinutes")}分鐘內完成${displayVariable(targetAirChanges, "targetAirChanges")}次換氣。先求體積並將分鐘換成秒，反求所需風量（m³/s，取至小數點後2位）。`,
  }),
  "local-exhaust-rectangular": localExhaustDefinition({
    key: "local-exhaust-rectangular",
    title: "矩形截面局排風量",
    expression: "A＝寬×高；Q＝V×A",
    variableUnits: { velocityMS: "m/s", widthM: "m", heightM: "m" },
    variableLabels: { velocityMS: "平均風速V", widthM: "矩形截面寬", heightM: "矩形截面高" },
    resultUnit: "m³/s",
    problemType: "direct-substitution",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("local-exhaust-rectangular"),
    calculate: ({ velocityMS, widthM, heightM }) => velocityMS * widthM * heightM,
    validateVariables: (variables) => requirePositive(variables, ["widthM", "heightM"], "local-exhaust-rectangular"),
    verify: ({ velocityMS, widthM, heightM }) => {
      const areaM2 = widthM * heightM;
      const rawFlowM3S = velocityMS * areaM2;
      const recomputedVelocityMS = rawFlowM3S / areaM2;
      return {
        method: "截面積、Q＝VA量綱與反算風速",
        detail: `A＝${displayVariable(widthM, "widthM")}×${displayVariable(heightM, "heightM")}＝${display6(areaM2)}m²；Q＝${displayVariable(velocityMS, "velocityMS")}×${display6(areaM2)}＝${display6(rawFlowM3S)}m³/s；反算V＝${display6(rawFlowM3S)}÷${display6(areaM2)}＝${display6(recomputedVelocityMS)}m/s。`,
        result: "[m/s]×[m²]＝[m³/s]且反算風速一致",
        metrics: {
          areaM2,
          rawFlowM3S,
          recomputedVelocityMS,
          velocityDifference: Math.abs(recomputedVelocityMS - velocityMS),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ velocityMS, widthM, heightM }) => `局部排氣矩形管截面寬${displayVariable(widthM, "widthM")}m、高${displayVariable(heightM, "heightM")}m，平均風速${displayVariable(velocityMS, "velocityMS")}m/s。依Q＝VA求風量（m³/s，取至小數點後2位）。`,
  }),
  "local-exhaust-rectangular-cm": localExhaustDefinition({
    key: "local-exhaust-rectangular-cm",
    title: "公分矩形截面換算局排風量",
    expression: "A＝(寬cm÷100)×(高cm÷100)；Q(m³/min)＝V×A×60",
    variableUnits: { velocityMS: "m/s", widthCm: "cm", heightCm: "cm" },
    variableLabels: { velocityMS: "平均風速V", widthCm: "矩形截面寬", heightCm: "矩形截面高" },
    resultUnit: "m³/min",
    problemType: "unit-conversion",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("local-exhaust-rectangular-cm"),
    calculate: ({ velocityMS, widthCm, heightCm }) => velocityMS * (widthCm / 100) * (heightCm / 100) * 60,
    validateVariables: (variables) => requirePositive(variables, ["widthCm", "heightCm"], "local-exhaust-rectangular-cm"),
    verify: ({ velocityMS, widthCm, heightCm }) => {
      const widthM = widthCm / 100;
      const heightM = heightCm / 100;
      const areaM2 = widthM * heightM;
      const rawFlowM3Min = velocityMS * areaM2 * 60;
      const recomputedVelocityMS = rawFlowM3Min / 60 / areaM2;
      return {
        method: "公分換公尺、Q＝VA與時間單位反算",
        detail: `寬${displayVariable(widthCm, "widthCm")}÷100＝${display6(widthM)}m，高${displayVariable(heightCm, "heightCm")}÷100＝${display6(heightM)}m，A＝${display6(areaM2)}m²；Q＝${displayVariable(velocityMS, "velocityMS")}×${display6(areaM2)}×60＝${display6(rawFlowM3Min)}m³/min；反算V＝${display6(rawFlowM3Min)}÷60÷${display6(areaM2)}＝${display6(recomputedVelocityMS)}m/s。`,
        result: "長度、時間與Q＝VA量綱一致",
        metrics: {
          widthM,
          heightM,
          areaM2,
          rawFlowM3Min,
          recomputedVelocityMS,
          velocityDifference: Math.abs(recomputedVelocityMS - velocityMS),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ velocityMS, widthCm, heightCm }) => `局部排氣矩形管截面寬${displayVariable(widthCm, "widthCm")}cm、高${displayVariable(heightCm, "heightCm")}cm，平均風速${displayVariable(velocityMS, "velocityMS")}m/s。先把公分換成公尺，再依Q＝VA求風量（m³/min，取至小數點後2位）。`,
  }),
  "local-exhaust-velocity-reverse": localExhaustDefinition({
    key: "local-exhaust-velocity-reverse",
    title: "矩形截面反求局排風速",
    expression: "A＝寬×高；V＝Q÷A",
    variableUnits: { flowM3S: "m³/s", widthM: "m", heightM: "m" },
    variableLabels: { flowM3S: "風量Q", widthM: "矩形截面寬", heightM: "矩形截面高" },
    resultUnit: "m/s",
    problemType: "reverse-unknown",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("local-exhaust-velocity-reverse"),
    calculate: ({ flowM3S, widthM, heightM }) => exactDecimalDivide(flowM3S, widthM * heightM),
    validateVariables: (variables) => requirePositive(variables, ["widthM", "heightM"], "local-exhaust-velocity-reverse"),
    verify: ({ flowM3S, widthM, heightM }, answer) => {
      const area = widthM * heightM;
      const rawVelocity = exactDecimalDivide(flowM3S, area);
      const recomputedFlow = rawVelocity * area;
      return {
        method: "未四捨五入值代回Q＝VA",
        detail: `截面積A＝${display6(area)}m²；未四捨五入風速＝${display6(rawVelocity)}m/s，代回Q＝${display6(rawVelocity)}×${display6(area)}＝${display6(recomputedFlow)}m³/s，與題給Q ${displayVariable(flowM3S, "flowM3S")}m³/s一致；最後取2位為${display2(answer)}m/s。`,
        result: "原始值代回一致，最後一步捨入",
        metrics: {
          areaM2: area,
          rawVelocityMS: flowM3S / area,
          recomputedFlowM3S: (flowM3S / area) * area,
          flowDifference: Math.abs((flowM3S / area) * area - flowM3S),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ flowM3S, widthM, heightM }) => `局部排氣矩形管截面寬${displayVariable(widthM, "widthM")}m、高${displayVariable(heightM, "heightM")}m，風量為${displayVariable(flowM3S, "flowM3S")}m³/s。依Q＝VA反求平均風速（m/s，取至小數點後2位）。`,
  }),
  "local-exhaust-circular-integrated": localExhaustDefinition({
    key: "local-exhaust-circular-integrated",
    title: "圓管直徑換算與局排風量整合",
    expression: "d(m)＝d(mm)÷1000；A＝πd²÷4；Q(m³/min)＝V×A×60",
    variableUnits: { velocityMS: "m/s", diameterMm: "mm" },
    variableLabels: { velocityMS: "平均風速V", diameterMm: "圓管內徑d" },
    resultUnit: "m³/min",
    problemType: "cross-formula-integration",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("local-exhaust-circular-integrated"),
    calculate: ({ velocityMS, diameterMm }) => velocityMS * Math.PI * (diameterMm / 1_000) ** 2 / 4 * 60,
    validateVariables: (variables) => requirePositive(variables, ["diameterMm"], "local-exhaust-circular-integrated"),
    verify: ({ velocityMS, diameterMm }) => {
      const diameterM = diameterMm / 1_000;
      const areaM2 = Math.PI * diameterM ** 2 / 4;
      const rawFlowM3Min = velocityMS * areaM2 * 60;
      const recomputedVelocityMS = rawFlowM3Min / 60 / areaM2;
      return {
        method: "直徑、圓面積、Q＝VA與時間單位反算",
        detail: `d＝${displayVariable(diameterMm, "diameterMm")}÷1,000＝${display6(diameterM)}m；A＝π×${display6(diameterM)}²÷4＝${display6(areaM2)}m²；Q＝${displayVariable(velocityMS, "velocityMS")}×${display6(areaM2)}×60＝${display6(rawFlowM3Min)}m³/min；反算V＝${display6(rawFlowM3Min)}÷60÷${display6(areaM2)}＝${display6(recomputedVelocityMS)}m/s。`,
        result: "圓管幾何、時間與Q＝VA量綱一致",
        metrics: {
          diameterM,
          areaM2,
          rawFlowM3Min,
          recomputedVelocityMS,
          velocityDifference: Math.abs(recomputedVelocityMS - velocityMS),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ velocityMS, diameterMm }) => `局部排氣圓管內徑${displayVariable(diameterMm, "diameterMm")}mm，平均風速${displayVariable(velocityMS, "velocityMS")}m/s。先換算直徑與圓形截面積，再依Q＝VA求風量（m³/min，取至小數點後2位）。`,
  }),
  "risk-score": riskDefinition({
    key: "risk-score",
    title: "公司自訂5×5矩陣風險值",
    expression: "R＝可能性L×嚴重度S",
    variableUnits: { likelihood: "級", severity: "級" },
    variableLabels: { likelihood: "可能性L", severity: "嚴重度S" },
    problemType: "direct-substitution",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("risk-score"),
    calculate: ({ likelihood, severity }) => likelihood * severity,
    validateVariables: ({ likelihood, severity }) => {
      validateRiskRating(likelihood, "likelihood", "risk-score");
      validateRiskRating(severity, "severity", "risk-score");
    },
    verify: ({ likelihood, severity }) => riskVerification(likelihood, severity),
    buildPrompt: ({ likelihood, severity }) => riskScalePrompt(`某危害可能性L＝${displayVariable(likelihood, "likelihood")}、嚴重度S＝${displayVariable(severity, "severity")}，求風險值R（取至小數點後2位）。`),
  }),
  "risk-score-percent": riskDefinition({
    key: "risk-score-percent",
    title: "風險值換算占矩陣上限百分比",
    expression: "R＝L×S；上限占比＝R÷25×100%",
    variableUnits: { likelihood: "級", severity: "級" },
    variableLabels: { likelihood: "可能性L", severity: "嚴重度S" },
    resultUnit: "%",
    problemType: "unit-conversion",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("risk-score-percent"),
    calculate: ({ likelihood, severity }) => likelihood * severity / 25 * 100,
    validateVariables: ({ likelihood, severity }) => {
      validateRiskRating(likelihood, "likelihood", "risk-score-percent");
      validateRiskRating(severity, "severity", "risk-score-percent");
    },
    verify: ({ likelihood, severity }) => {
      const rawScore = likelihood * severity;
      const rawPercent = rawScore / 25 * 100;
      const recomputedScore = rawPercent / 100 * 25;
      return {
        method: "風險值、上限百分比與反算分數",
        detail: `R＝${displayVariable(likelihood, "likelihood")}×${displayVariable(severity, "severity")}＝${display6(rawScore)}；${display6(rawScore)}÷25×100%＝${display6(rawPercent)}%；反算${display6(rawPercent)}÷100×25＝${display6(recomputedScore)}分。`,
        result: "風險值與百分比反算一致",
        metrics: {
          rawScore,
          rawPercent,
          recomputedScore,
          scoreDifference: Math.abs(recomputedScore - rawScore),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ likelihood, severity }) => riskScalePrompt(`某危害可能性L＝${displayVariable(likelihood, "likelihood")}、嚴重度S＝${displayVariable(severity, "severity")}。先求R，再換算為矩陣最高25分的百分比（取至小數點後2位）。`),
  }),
  "risk-severity-reverse": riskDefinition({
    key: "risk-severity-reverse",
    title: "依目標風險值反求嚴重度",
    expression: "S＝目標風險值R÷可能性L",
    variableUnits: { targetRisk: "分", likelihood: "級" },
    variableLabels: { targetRisk: "目標風險值R", likelihood: "可能性L" },
    resultUnit: "級",
    problemType: "reverse-unknown",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("risk-severity-reverse"),
    calculate: ({ targetRisk, likelihood }) => targetRisk / likelihood,
    validateVariables: ({ targetRisk, likelihood }) => {
      validateRiskRating(likelihood, "likelihood", "risk-severity-reverse");
      const severity = targetRisk / likelihood;
      if (!Number.isInteger(severity) || severity < 1 || severity > 5) {
        throw new RangeError("risk-severity-reverse 反求嚴重度必須為整數且介於1 至 5");
      }
    },
    verify: ({ targetRisk, likelihood }, answer) => {
      const rawSeverity = targetRisk / likelihood;
      const recomputedRisk = likelihood * rawSeverity;
      return {
        method: "代回風險乘積",
        detail: `S＝${displayVariable(targetRisk, "targetRisk")}÷${displayVariable(likelihood, "likelihood")}＝${display6(rawSeverity)}；代回L×S＝${displayVariable(likelihood, "likelihood")}×${display6(rawSeverity)}＝${display6(recomputedRisk)}，與目標風險值一致；最後取2位為${display2(answer)}級。`,
        result: "反求等級與乘積一致",
        metrics: {
          rawSeverity,
          recomputedRisk,
          riskDifference: Math.abs(recomputedRisk - targetRisk),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ targetRisk, likelihood }) => riskScalePrompt(`某危害目標風險值R＝${displayVariable(targetRisk, "targetRisk")}，可能性L＝${displayVariable(likelihood, "likelihood")}。反求嚴重度S（級，取至小數點後2位）。`),
  }),
  "risk-priority-integrated": riskDefinition({
    key: "risk-priority-integrated",
    title: "兩危害風險值與控制優先順序",
    expression: "R₁＝L₁×S₁；R₂＝L₂×S₂；優先分數＝max(R₁,R₂)",
    variableUnits: { likelihood1: "級", severity1: "級", likelihood2: "級", severity2: "級" },
    variableLabels: { likelihood1: "危害一可能性L₁", severity1: "危害一嚴重度S₁", likelihood2: "危害二可能性L₂", severity2: "危害二嚴重度S₂" },
    problemType: "cross-formula-integration",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("risk-priority-integrated"),
    calculate: ({ likelihood1, severity1, likelihood2, severity2 }) => Math.max(likelihood1 * severity1, likelihood2 * severity2),
    validateVariables: ({ likelihood1, severity1, likelihood2, severity2 }) => {
      for (const [key, value] of Object.entries({ likelihood1, severity1, likelihood2, severity2 })) {
        validateRiskRating(value, key, "risk-priority-integrated");
      }
    },
    verify: ({ likelihood1, severity1, likelihood2, severity2 }) => {
      const first = likelihood1 * severity1;
      const second = likelihood2 * severity2;
      return {
        method: "分別計算後比較控制優先順序",
        detail: `危害一R₁＝${likelihood1}×${severity1}＝${display6(first)}；危害二R₂＝${likelihood2}×${severity2}＝${display6(second)}；較高分為${display6(Math.max(first, second))}。`,
        result: first === second ? "兩危害同分，並列優先" : first > second ? "危害一優先控制" : "危害二優先控制",
        metrics: {
          risk1: first,
          risk2: second,
          priorityScore: Math.max(first, second),
          minimumScore: 1,
          maximumScore: 25,
        },
      };
    },
    buildPrompt: ({ likelihood1, severity1, likelihood2, severity2 }) => riskScalePrompt(`危害一L₁＝${displayVariable(likelihood1, "likelihood1")}、S₁＝${displayVariable(severity1, "severity1")}；危害二L₂＝${displayVariable(likelihood2, "likelihood2")}、S₂＝${displayVariable(severity2, "severity2")}。分別求風險值並以較高者決定控制優先順序，填入優先風險分數（取至小數點後2位）。`),
  }),
  "concentration-percent-to-ppm": concentrationDefinition({
    key: "concentration-percent-to-ppm",
    title: "體積百分比換算ppm",
    expression: "ppm＝體積百分比(%)×10,000",
    variableUnits: { percentVv: "% (v/v)" },
    variableLabels: { percentVv: "氣體體積百分比" },
    resultUnit: "ppm",
    problemType: "direct-substitution",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("concentration-percent-to-ppm"),
    calculate: ({ percentVv }) => percentVv * 10_000,
    validateVariables: ({ percentVv }) => validatePercentVv(percentVv, "concentration-percent-to-ppm"),
    verify: ({ percentVv }) => {
      const rawPpm = percentVv * 10_000;
      const recomputedPercentVv = rawPpm / 10_000;
      return {
        method: "10,000倍換算並反算體積百分比",
        detail: `${displayVariable(percentVv, "percentVv")}×10,000＝${display6(rawPpm)}ppm；反算${display6(rawPpm)}÷10,000＝${display6(recomputedPercentVv)}% (v/v)。`,
        result: "百分比與ppm反算一致且位於物理範圍內",
        metrics: {
          rawPpm,
          recomputedPercentVv,
          concentrationDifference: Math.abs(recomputedPercentVv - percentVv),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ percentVv }) => `某氣體濃度為${displayVariable(percentVv, "percentVv")}% (v/v)。依1%＝10,000 ppm換算為ppm（取至小數點後2位）。`,
  }),
  "concentration-ppm-to-percent": concentrationDefinition({
    key: "concentration-ppm-to-percent",
    title: "ppm換算體積百分比",
    expression: "體積百分比(%)＝ppm÷10,000",
    variableUnits: { ppm: "ppm" },
    variableLabels: { ppm: "氣體濃度" },
    resultUnit: "% (v/v)",
    problemType: "unit-conversion",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("concentration-ppm-to-percent"),
    calculate: ({ ppm }) => ppm / 10_000,
    validateVariables: ({ ppm }) => validatePpm(ppm, "concentration-ppm-to-percent"),
    verify: ({ ppm }) => {
      const rawPercentVv = ppm / 10_000;
      const recomputedPpm = rawPercentVv * 10_000;
      return {
        method: "10,000倍換算並反算ppm",
        detail: `${displayVariable(ppm, "ppm")}÷10,000＝${display6(rawPercentVv)}% (v/v)；反算${display6(rawPercentVv)}×10,000＝${display6(recomputedPpm)}ppm。`,
        result: "ppm與百分比反算一致且位於物理範圍內",
        metrics: {
          rawPercentVv,
          recomputedPpm,
          concentrationDifference: Math.abs(recomputedPpm - ppm),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ ppm }) => `某氣體濃度為${displayVariable(ppm, "ppm")}ppm。依1%＝10,000 ppm換算為體積百分比（% (v/v)，取至小數點後2位）。`,
  }),
  "concentration-ppm-to-mgm3": concentrationDefinition({
    key: "concentration-ppm-to-mgm3",
    title: "標準條件ppm反求mg/m³",
    expression: "25°C、1 atm時：mg/m³＝ppm×分子量MW÷24.45",
    variableUnits: { ppm: "ppm", molecularWeight: "g/mol", temperatureC: "°C", pressureAtm: "atm" },
    variableLabels: { ppm: "體積濃度", molecularWeight: "分子量MW", temperatureC: "溫度假設", pressureAtm: "壓力假設" },
    resultUnit: "mg/m³",
    problemType: "reverse-unknown",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("concentration-ppm-to-mgm3"),
    calculate: ({ ppm, molecularWeight }) => ppm * molecularWeight / 24.45,
    validateVariables: (variables) => {
      validatePpm(variables.ppm, "concentration-ppm-to-mgm3");
      validateStandardGasConditions(variables, "concentration-ppm-to-mgm3");
    },
    verify: ({ ppm, molecularWeight }) => {
      const rawMgm3 = ppm * molecularWeight / 24.45;
      const recomputedPpm = rawMgm3 * 24.45 / molecularWeight;
      return {
        method: "25°C、1 atm質量濃度換算並反算ppm",
        detail: `${displayVariable(ppm, "ppm")}×${displayVariable(molecularWeight, "molecularWeight")}÷24.45＝${display6(rawMgm3)}mg/m³；反算${display6(rawMgm3)}×24.45÷${displayVariable(molecularWeight, "molecularWeight")}＝${display6(recomputedPpm)}ppm。`,
        result: "標準溫壓下ppm與mg/m³反算一致",
        metrics: {
          rawMgm3,
          recomputedPpm,
          concentrationDifference: Math.abs(recomputedPpm - ppm),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ ppm, molecularWeight, temperatureC, pressureAtm }) => `氣體濃度為${displayVariable(ppm, "ppm")}ppm，分子量MW＝${displayVariable(molecularWeight, "molecularWeight")}g/mol；明示假設溫度${displayVariable(temperatureC, "temperatureC")}°C、壓力${displayVariable(pressureAtm, "pressureAtm")} atm，使用莫耳體積24.45 L/mol。反求mg/m³（取至小數點後2位）。`,
  }),
  "concentration-integrated": concentrationDefinition({
    key: "concentration-integrated",
    title: "百分比、ppm與mg/m³跨式換算",
    expression: "ppm＝%×10,000；25°C、1 atm時mg/m³＝ppm×MW÷24.45",
    variableUnits: { percentVv: "% (v/v)", molecularWeight: "g/mol", temperatureC: "°C", pressureAtm: "atm" },
    variableLabels: { percentVv: "氣體體積百分比", molecularWeight: "分子量MW", temperatureC: "溫度假設", pressureAtm: "壓力假設" },
    resultUnit: "mg/m³",
    problemType: "cross-formula-integration",
    sourceRefs: sourceRefsForVentilationRiskConcentrationFormula("concentration-integrated"),
    calculate: ({ percentVv, molecularWeight }) => percentVv * 10_000 * molecularWeight / 24.45,
    validateVariables: (variables) => {
      validatePercentVv(variables.percentVv, "concentration-integrated");
      validateStandardGasConditions(variables, "concentration-integrated");
    },
    verify: ({ percentVv, molecularWeight }) => {
      const intermediatePpm = percentVv * 10_000;
      const rawMgm3 = intermediatePpm * molecularWeight / 24.45;
      const recomputedPercentVv = rawMgm3 * 24.45 / molecularWeight / 10_000;
      return {
        method: "百分比跨ppm與mg/m³後反算原濃度",
        detail: `${displayVariable(percentVv, "percentVv")}×10,000＝${display6(intermediatePpm)}ppm；${display6(intermediatePpm)}×${displayVariable(molecularWeight, "molecularWeight")}÷24.45＝${display6(rawMgm3)}mg/m³；反算${display6(rawMgm3)}×24.45÷${displayVariable(molecularWeight, "molecularWeight")}÷10,000＝${display6(recomputedPercentVv)}% (v/v)。`,
        result: "兩階段換算與原百分比反算一致",
        metrics: {
          intermediatePpm,
          rawMgm3,
          recomputedPercentVv,
          concentrationDifference: Math.abs(recomputedPercentVv - percentVv),
          tolerance: 0.005,
        },
      };
    },
    buildPrompt: ({ percentVv, molecularWeight, temperatureC, pressureAtm }) => `氣體濃度為${displayVariable(percentVv, "percentVv")}% (v/v)，分子量MW＝${displayVariable(molecularWeight, "molecularWeight")}g/mol；明示假設溫度${displayVariable(temperatureC, "temperatureC")}°C、壓力${displayVariable(pressureAtm, "pressureAtm")} atm，使用莫耳體積24.45 L/mol。先換成ppm，再求mg/m³（取至小數點後2位）。`,
  }),
});

export const skillFormulaDefinitions = Object.freeze({
  ...occupationalInjuryFormulaDefinitions,
  ...exposureNoiseHeatFormulaDefinitions,
  ...ventilationRiskConcentrationFormulaDefinitions,
});

function riskVerification(likelihood, severity) {
  const score = likelihood * severity;
  return {
    method: "乘積與公司自訂門檻檢查",
    detail: `R＝L×S＝${displayVariable(likelihood, "likelihood")}×${displayVariable(severity, "severity")}＝${display6(score)}；分數位於1至25且依本題公司自訂5×5示例門檻屬${riskTier(score)}風險。`,
    result: `${riskTier(score)}風險；尺度並非法定唯一`,
    metrics: {
      rawScore: score,
      minimumScore: 1,
      maximumScore: 25,
    },
  };
}

function mixedExposureVerification(rawRatio) {
  return {
    method: "逐項比值重算與法規門檻判讀",
    detail: `以未四捨五入數值重算總和＝${display6(rawRatio)}；最後取2位為${display2(rawRatio)}，再與1比較。`,
    result: rawRatio > 1 ? "總和大於1，超出容許濃度" : rawRatio === 1 ? "總和等於1，未大於1，不屬超出" : "總和小於1，未超出容許濃度",
  };
}

function noiseDoseVerification(rawDose) {
  return {
    method: "時間比值與百分比反算",
    detail: `各段時間比值相加後乘100%，未四捨五入劑量＝${display6(rawDose)}%；最後取2位為${display2(rawDose)}%。`,
    result: rawDose > 100 ? "劑量超過100%" : rawDose === 100 ? "劑量等於100%" : "劑量未超過100%",
  };
}

function wbgtVerification(rawWbgt, coefficientCheck) {
  return {
    method: "係數和、日曬分流與末位捨入檢查",
    detail: `${coefficientCheck}；以未四捨五入值重算WBGT＝${display6(rawWbgt)}°C，最後取2位為${display2(rawWbgt)}°C。`,
    result: "係數、分流與捨入一致",
  };
}

function wbgtTimeConversionVerification(rawWbgt, time2Hours) {
  return {
    method: "時間單位換算與加權平均檢查",
    detail: `第二段${displayVariable(time2Hours, "time2Hours")}小時×60＝${display6(time2Hours * 60)}分鐘；以統一後的分鐘重算時量平均WBGT＝${display6(rawWbgt)}°C，最後取2位為${display2(rawWbgt)}°C。`,
    result: "時間單位、加權平均與捨入一致",
  };
}

function allowableNoiseHours(levelDb) {
  return 8 * 2 ** ((90 - levelDb) / 5);
}

function validateNoiseLevel(levelDb, key) {
  if (levelDb < 90 || levelDb > 115 || levelDb % 5 !== 0) {
    throw new RangeError(`noise-dose-integrated.${key} 必須為90 至 115 dBA且採5 dB級距`);
  }
}

function calculateTimeWeightedWbgt({
  noSolarWetBulbC,
  noSolarGlobeC,
  noSolarMinutes,
  solarWetBulbC,
  solarGlobeC,
  solarDryBulbC,
  solarHours,
}) {
  const noSolarWbgt = 0.7 * noSolarWetBulbC + 0.3 * noSolarGlobeC;
  const solarWbgt = 0.7 * solarWetBulbC + 0.2 * solarGlobeC + 0.1 * solarDryBulbC;
  const solarMinutes = solarHours * 60;
  return (noSolarWbgt * noSolarMinutes + solarWbgt * solarMinutes) / (noSolarMinutes + solarMinutes);
}

export function calculateFormula(formulaKey, variables) {
  const formula = getSkillFormulaDefinition(formulaKey);
  if (!formula) throw new Error(`未知術科公式：${String(formulaKey)}`);
  if (!variables || typeof variables !== "object" || Array.isArray(variables)) {
    throw new TypeError(`${formulaKey} variables 必須為物件`);
  }

  const variableKeys = Object.keys(formula.variableUnits);
  const suppliedKeys = Object.keys(variables);
  if (!sameKeys(suppliedKeys, variableKeys)) {
    const missing = variableKeys.filter((key) => !suppliedKeys.includes(key));
    const additional = suppliedKeys.filter((key) => !variableKeys.includes(key));
    throw new RangeError(
      `${formulaKey} variables 欄位與公式定義不一致；缺少：${missing.join(", ") || "無"}；額外：${additional.join(", ") || "無"}`,
    );
  }
  for (const key of variableKeys) {
    const value = variables[key];
    if (!Number.isFinite(value)) throw new RangeError(`${formulaKey}.${key} 必須為有限數值`);
    if (value < 0) throw new RangeError(`${formulaKey}.${key} 不得為負`);
  }
  formula.validateVariables?.({ ...variables });
  if (Object.hasOwn(formula.variableUnits, "hours") && variables.hours <= 0) {
    throw new RangeError(`${formulaKey}.hours 必須大於 0`);
  }

  const rawResult = formula.calculate({ ...variables });
  if (!Number.isFinite(rawResult)) throw new RangeError(`${formulaKey} 計算結果必須為有限數值`);
  formula.validateResult?.(rawResult);
  return roundFormulaValue(rawResult, formula.precision);
}

export function buildFormulaVerification(formulaKey, variables, numericAnswer) {
  const formula = getSkillFormulaDefinition(formulaKey);
  if (!formula) throw new Error(`未知術科公式：${String(formulaKey)}`);
  const calculatedAnswer = calculateFormula(formulaKey, variables);
  if (numericAnswer !== undefined && !Object.is(numericAnswer, calculatedAnswer)) {
    throw new RangeError(`${formulaKey} verification 答案與公式計算結果不一致`);
  }
  const verification = formula.verify({ ...variables }, calculatedAnswer);
  return {
    ...verification,
    metrics: {
      ...verification.metrics,
      displayedVariables: Object.fromEntries(
        Object.keys(formula.variableUnits).map((key) => [key, displayVariable(variables[key], key)]),
      ),
    },
  };
}

export function buildFormulaCalculationSteps(formulaKey, variables) {
  const formula = getSkillFormulaDefinition(formulaKey);
  if (!formula) throw new Error(`未知術科公式：${String(formulaKey)}`);
  calculateFormula(formulaKey, variables);
  const v = (key) => displayVariable(variables[key], key);
  const known = Object.keys(formula.variableUnits)
    .map((key) => `${formula.variableLabels[key]}＝${v(key)}${formula.variableUnits[key]}`)
    .join("；");

  switch (formulaKey) {
    case "mixed-exposure-ratio": {
      const raw = variables.concentration1 / variables.limit1 + variables.concentration2 / variables.limit2;
      return [{ label: "數值代入與比值加總", detail: `${known}；${v("concentration1")}÷${v("limit1")}＋${v("concentration2")}÷${v("limit2")}＝${display6(raw)}。` }];
    }
    case "mixed-exposure-percent": {
      const first = variables.percentOfLimit1 / 100;
      const second = variables.percentOfLimit2 / 100;
      return [{ label: "百分比換算與加總", detail: `${known}；${v("percentOfLimit1")}%÷100＝${display6(first)}，${v("percentOfLimit2")}%÷100＝${display6(second)}；總比值＝${display6(first + second)}。` }];
    }
    case "mixed-exposure-reverse": {
      const first = variables.concentration1 / variables.limit1;
      const raw = (variables.targetRatio - first) * variables.limit2;
      return [{ label: "移項反求並代入", detail: `${known}；既有比值＝${v("concentration1")}÷${v("limit1")}＝${display6(first)}；C₂＝(${v("targetRatio")}－${display6(first)})×${v("limit2")}＝${display6(raw)}ppm。` }];
    }
    case "mixed-exposure-integrated": {
      const first = variables.concentration1 / variables.limit1;
      const second = variables.percentOfLimit2 / 100;
      const third = variables.percentOfLimit3 / 100;
      return [
        { label: "題值代入", detail: known },
        { label: "跨式百分比換算", detail: `C₁/T₁＝${v("concentration1")}÷${v("limit1")}＝${display6(first)}；第二項${v("percentOfLimit2")}%÷100＝${display6(second)}；第三項${v("percentOfLimit3")}%÷100＝${display6(third)}。` },
        { label: "比值加總與門檻判讀", detail: `${display6(first)}＋${display6(second)}＋${display6(third)}＝${display6(first + second + third)}，再與1比較。` },
      ];
    }
    case "noise-dose-ratio": {
      const raw = variables.actualHours / variables.allowableHours * 100;
      return [{ label: "時間比值代入", detail: `${known}；${v("actualHours")}÷${v("allowableHours")}×100%＝${display6(raw)}%。` }];
    }
    case "noise-dose-minutes": {
      const allowableMinutes = variables.allowableHours * 60;
      const raw = variables.actualMinutes / allowableMinutes * 100;
      return [{ label: "時間換算與劑量代入", detail: `${known}；容許時間${v("allowableHours")}小時×60＝${display6(allowableMinutes)}分鐘；${v("actualMinutes")}÷${display6(allowableMinutes)}×100%＝${display6(raw)}%。` }];
    }
    case "noise-dose-reverse": {
      const raw = variables.targetDosePercent / 100 * variables.allowableHours;
      return [{ label: "反求時間代入", detail: `${known}；${v("targetDosePercent")}%÷100×${v("allowableHours")}小時＝${display6(raw)}小時。` }];
    }
    case "noise-dose-integrated": {
      const allowable1 = allowableNoiseHours(variables.level1Db);
      const allowable2 = allowableNoiseHours(variables.level2Db);
      const ratio1 = variables.actual1Hours / allowable1;
      const ratio2 = variables.actual2Hours / allowable2;
      return [
        { label: "題值代入", detail: known },
        { label: "依音壓級表求容許時間", detail: `${v("level1Db")} dBA對應T₁＝${display6(allowable1)}小時；${v("level2Db")} dBA對應T₂＝${display6(allowable2)}小時。` },
        { label: "時間比值加總", detail: `(${v("actual1Hours")}÷${display6(allowable1)}＋${v("actual2Hours")}÷${display6(allowable2)})×100%＝(${display6(ratio1)}＋${display6(ratio2)})×100%＝${display6((ratio1 + ratio2) * 100)}%。` },
      ];
    }
    case "wbgt-no-solar": {
      const raw = 0.7 * variables.naturalWetBulbC + 0.3 * variables.globeC;
      return [{ label: "無日曬公式代入", detail: `${known}；0.7×${v("naturalWetBulbC")}＋0.3×${v("globeC")}＝${display6(raw)}°C。` }];
    }
    case "wbgt-solar": {
      const raw = 0.7 * variables.naturalWetBulbC + 0.2 * variables.globeC + 0.1 * variables.dryBulbC;
      return [{ label: "有日曬公式代入", detail: `${known}；0.7×${v("naturalWetBulbC")}＋0.2×${v("globeC")}＋0.1×${v("dryBulbC")}＝${display6(raw)}°C。` }];
    }
    case "wbgt-reverse-wet-bulb": {
      const raw = (variables.wbgtC - 0.3 * variables.globeC) / 0.7;
      return [{ label: "移項反求濕球溫度", detail: `${known}；(${v("wbgtC")}－0.3×${v("globeC")})÷0.7＝${display6(raw)}°C。` }];
    }
    case "wbgt-time-weighted": {
      const noSolar = 0.7 * variables.noSolarWetBulbC + 0.3 * variables.noSolarGlobeC;
      const solar = 0.7 * variables.solarWetBulbC + 0.2 * variables.solarGlobeC + 0.1 * variables.solarDryBulbC;
      const solarMinutes = variables.solarHours * 60;
      const raw = (noSolar * variables.noSolarMinutes + solar * solarMinutes) / (variables.noSolarMinutes + solarMinutes);
      return [
        { label: "題值代入", detail: known },
        { label: "無日曬WBGT", detail: `0.7×${v("noSolarWetBulbC")}＋0.3×${v("noSolarGlobeC")}＝${display6(noSolar)}°C。` },
        { label: "有日曬WBGT", detail: `0.7×${v("solarWetBulbC")}＋0.2×${v("solarGlobeC")}＋0.1×${v("solarDryBulbC")}＝${display6(solar)}°C。` },
        { label: "時間換算", detail: `${v("solarHours")}小時×60＝${display6(solarMinutes)}分鐘；另一段為${v("noSolarMinutes")}分鐘。` },
        { label: "時量平均", detail: `(${display6(noSolar)}×${v("noSolarMinutes")}＋${display6(solar)}×${display6(solarMinutes)})÷(${v("noSolarMinutes")}＋${display6(solarMinutes)})＝${display6(raw)}°C。` },
      ];
    }
    case "wbgt-integrated": {
      const secondMinutes = variables.time2Hours * 60;
      const raw = (variables.wbgt1C * variables.time1Minutes + variables.wbgt2C * secondMinutes) / (variables.time1Minutes + secondMinutes);
      return [
        { label: "題值代入", detail: known },
        { label: "時間換算", detail: `${v("time2Hours")}小時×60＝${display6(secondMinutes)}分鐘；第一段為${v("time1Minutes")}分鐘。` },
        { label: "加權平均", detail: `(${v("wbgt1C")}×${v("time1Minutes")}＋${v("wbgt2C")}×${display6(secondMinutes)})÷(${v("time1Minutes")}＋${display6(secondMinutes)})＝${display6(raw)}°C。` },
      ];
    }
    case "ventilation-ach": {
      const hourlyFlow = variables.flowM3Min * 60;
      const raw = hourlyFlow / variables.roomVolumeM3;
      return [{ label: "每小時風量與換氣次數", detail: `${known}；${v("flowM3Min")}m³/min×60＝${display6(hourlyFlow)}m³/h；${display6(hourlyFlow)}÷${v("roomVolumeM3")}＝${display6(raw)}次/小時。` }];
    }
    case "ventilation-ach-m3s": {
      const flowM3Min = variables.flowM3S * 60;
      const raw = flowM3Min * 60 / variables.roomVolumeM3;
      return [
        { label: "風量時間單位換算", detail: `${known}；${v("flowM3S")}m³/s×60＝${display6(flowM3Min)}m³/min。` },
        { label: "換氣次數代入", detail: `${display6(flowM3Min)}×60÷${v("roomVolumeM3")}＝${display6(raw)}次/小時。` },
      ];
    }
    case "ventilation-volume-reverse": {
      const raw = variables.flowM3Min * 60 / variables.ach;
      return [{ label: "移項反求空間體積", detail: `${known}；V＝${v("flowM3Min")}×60÷${v("ach")}＝${display6(raw)}m³。` }];
    }
    case "ventilation-integrated": {
      const roomVolume = variables.lengthM * variables.widthM * variables.heightM;
      const durationSeconds = variables.durationMinutes * 60;
      const raw = variables.targetAirChanges * roomVolume / durationSeconds;
      return [
        { label: "房間體積", detail: `${known}；V＝${v("lengthM")}×${v("widthM")}×${v("heightM")}＝${display6(roomVolume)}m³。` },
        { label: "時間換算", detail: `${v("durationMinutes")}分鐘×60＝${display6(durationSeconds)}秒。` },
        { label: "總換氣量與風量", detail: `總換氣量＝${v("targetAirChanges")}×${display6(roomVolume)}＝${display6(variables.targetAirChanges * roomVolume)}m³；Q＝${display6(variables.targetAirChanges * roomVolume)}÷${display6(durationSeconds)}＝${display6(raw)}m³/s。` },
      ];
    }
    case "local-exhaust-rectangular": {
      const area = variables.widthM * variables.heightM;
      const raw = variables.velocityMS * area;
      return [
        { label: "矩形截面積", detail: `${known}；A＝${v("widthM")}×${v("heightM")}＝${display6(area)}m²。` },
        { label: "Q＝VA代入", detail: `Q＝${v("velocityMS")}×${display6(area)}＝${display6(raw)}m³/s。` },
      ];
    }
    case "local-exhaust-rectangular-cm": {
      const widthM = variables.widthCm / 100;
      const heightM = variables.heightCm / 100;
      const area = widthM * heightM;
      const flowM3S = variables.velocityMS * area;
      return [
        { label: "長度與矩形面積換算", detail: `${known}；${v("widthCm")}cm÷100＝${display6(widthM)}m；${v("heightCm")}cm÷100＝${display6(heightM)}m；A＝${display6(area)}m²。` },
        { label: "Q＝VA", detail: `${v("velocityMS")}×${display6(area)}＝${display6(flowM3S)}m³/s。` },
        { label: "風量時間單位換算", detail: `${display6(flowM3S)}m³/s×60＝${display6(flowM3S * 60)}m³/min。` },
      ];
    }
    case "local-exhaust-velocity-reverse": {
      const area = variables.widthM * variables.heightM;
      const raw = exactDecimalDivide(variables.flowM3S, area);
      return [
        { label: "矩形截面積", detail: `${known}；A＝${v("widthM")}×${v("heightM")}＝${display6(area)}m²。` },
        { label: "移項反求風速", detail: `V＝${v("flowM3S")}÷${display6(area)}＝${display6(raw)}m/s。` },
      ];
    }
    case "local-exhaust-circular-integrated": {
      const diameterM = variables.diameterMm / 1_000;
      const area = Math.PI * diameterM ** 2 / 4;
      const flowM3S = variables.velocityMS * area;
      return [
        { label: "直徑換算", detail: `${known}；${v("diameterMm")}mm÷1,000＝${display6(diameterM)}m。` },
        { label: "圓形截面積", detail: `A＝π×${display6(diameterM)}²÷4＝${display6(area)}m²。` },
        { label: "Q＝VA與時間換算", detail: `Q＝${v("velocityMS")}×${display6(area)}＝${display6(flowM3S)}m³/s；×60＝${display6(flowM3S * 60)}m³/min。` },
      ];
    }
    case "risk-score": {
      const raw = variables.likelihood * variables.severity;
      return [{ label: "公司矩陣風險乘積", detail: `${known}；R＝${v("likelihood")}×${v("severity")}＝${display6(raw)}，依題示門檻屬${riskTier(raw)}風險。` }];
    }
    case "risk-score-percent": {
      const score = variables.likelihood * variables.severity;
      const raw = score / 25 * 100;
      return [
        { label: "公司矩陣風險乘積", detail: `${known}；R＝${v("likelihood")}×${v("severity")}＝${display6(score)}。` },
        { label: "換算矩陣上限百分比", detail: `${display6(score)}÷25×100%＝${display6(raw)}%。` },
      ];
    }
    case "risk-severity-reverse": {
      const raw = variables.targetRisk / variables.likelihood;
      return [{ label: "移項反求嚴重度", detail: `${known}；S＝${v("targetRisk")}÷${v("likelihood")}＝${display6(raw)}級。` }];
    }
    case "risk-priority-integrated": {
      const first = variables.likelihood1 * variables.severity1;
      const second = variables.likelihood2 * variables.severity2;
      return [
        { label: "危害一風險值", detail: `${known}；R₁＝${v("likelihood1")}×${v("severity1")}＝${display6(first)}。` },
        { label: "危害二風險值", detail: `R₂＝${v("likelihood2")}×${v("severity2")}＝${display6(second)}。` },
        { label: "比較控制優先順序", detail: `${display6(first)}與${display6(second)}相比，優先風險分數＝${display6(Math.max(first, second))}。` },
      ];
    }
    case "concentration-percent-to-ppm": {
      const raw = variables.percentVv * 10_000;
      return [{ label: "百分比濃度換算", detail: `${known}；${v("percentVv")}%×10,000＝${display6(raw)}ppm。` }];
    }
    case "concentration-ppm-to-percent": {
      const raw = variables.ppm / 10_000;
      return [{ label: "ppm濃度換算", detail: `${known}；${v("ppm")}ppm÷10,000＝${display6(raw)}% (v/v)。` }];
    }
    case "concentration-ppm-to-mgm3": {
      const raw = variables.ppm * variables.molecularWeight / 24.45;
      return [
        { label: "確認濃度換算適用條件", detail: `${known}；溫度${v("temperatureC")}°C、壓力${v("pressureAtm")} atm，使用24.45 L/mol。` },
        { label: "反求質量濃度", detail: `${v("ppm")}×${v("molecularWeight")}÷24.45＝${display6(raw)}mg/m³。` },
      ];
    }
    case "concentration-integrated": {
      const ppm = variables.percentVv * 10_000;
      const raw = ppm * variables.molecularWeight / 24.45;
      return [
        { label: "百分比濃度換算ppm", detail: `${known}；${v("percentVv")}%×10,000＝${display6(ppm)}ppm。` },
        { label: "ppm與質量濃度換算", detail: `在${v("temperatureC")}°C、${v("pressureAtm")} atm及MW＝${v("molecularWeight")}g/mol下，${display6(ppm)}×${v("molecularWeight")}÷24.45＝${display6(raw)}mg/m³。` },
      ];
    }
    default:
      throw new Error(`${formulaKey} 未定義逐題計算步驟`);
  }
}

export function getSkillFormulaDefinition(formulaKey) {
  return Object.hasOwn(skillFormulaDefinitions, formulaKey) ? skillFormulaDefinitions[formulaKey] : undefined;
}

export function buildFormulaPrompt(formulaKey, variables) {
  const formula = getSkillFormulaDefinition(formulaKey);
  if (!formula) throw new Error(`未知術科公式：${String(formulaKey)}`);
  return formula.buildPrompt({ ...variables });
}

export function formatFormulaValue(value, precision) {
  if (!Number.isFinite(value)) throw new RangeError("顯示值必須為有限數值");
  if (!Number.isInteger(precision) || precision < 0) throw new RangeError("顯示精度必須為非負整數");
  return roundFormulaValue(value, precision).toFixed(precision);
}

export function formatFormulaVariableValue(value, variableKey) {
  if (!Number.isFinite(value)) throw new RangeError("顯示變數必須為有限數值");
  const { sign, integerDigits, fractionDigits, exponent } = parseDecimalRepresentation(value);
  const digits = `${integerDigits}${fractionDigits}`;
  const decimalPoint = integerDigits.length + exponent;
  let wholeDigits;
  let displayedFraction;

  if (decimalPoint <= 0) {
    wholeDigits = "0";
    displayedFraction = `${"0".repeat(-decimalPoint)}${digits}`;
  } else if (decimalPoint >= digits.length) {
    wholeDigits = `${digits}${"0".repeat(decimalPoint - digits.length)}`;
    displayedFraction = "";
  } else {
    wholeDigits = digits.slice(0, decimalPoint);
    displayedFraction = digits.slice(decimalPoint);
  }

  const minimumFractionDigits = variableKey === "fr" || variableKey === "sr" ? 2 : 0;
  displayedFraction = displayedFraction.padEnd(minimumFractionDigits, "0");
  const groupedWhole = wholeDigits.replace(/\B(?=(\d{3})+(?!\d))/gu, ",");
  return `${sign}${groupedWhole}${displayedFraction ? `.${displayedFraction}` : ""}`;
}

export function roundFormulaValue(value, precision) {
  if (!Number.isFinite(value)) throw new RangeError("捨入值必須為有限數值");
  if (!Number.isInteger(precision) || precision < 0 || precision > 100) {
    throw new RangeError("捨入精度必須為 0 至 100 的整數");
  }

  // Number#toString supplies the shortest round-trippable decimal form. Round
  // that decimal with integer arithmetic so binary floating-point distance from
  // a .5 boundary cannot change the result. Ties use decimal half-up semantics:
  // increase the magnitude, including for negative values.
  const { sign, integerDigits, fractionDigits, exponent } = parseDecimalRepresentation(value);
  const coefficient = BigInt(`${integerDigits}${fractionDigits}`);
  const decimalExponent = exponent - fractionDigits.length;
  const scaleShift = decimalExponent + precision;
  let roundedCoefficient;

  if (scaleShift >= 0) {
    roundedCoefficient = coefficient * 10n ** BigInt(scaleShift);
  } else {
    const divisor = 10n ** BigInt(-scaleShift);
    const quotient = coefficient / divisor;
    const remainder = coefficient % divisor;
    roundedCoefficient = quotient + (remainder * 2n >= divisor ? 1n : 0n);
  }

  const digits = roundedCoefficient.toString().padStart(precision + 1, "0");
  const unsignedDecimal = precision === 0
    ? digits
    : `${digits.slice(0, -precision)}.${digits.slice(-precision)}`;
  return Number(`${sign}${unsignedDecimal}`);
}

function display2(value) {
  return formatFormulaValue(Number(value), 2);
}

function display6(value) {
  return formatFormulaValue(Number(value), 6);
}

function displayVariable(value, variableKey) {
  return formatFormulaVariableValue(Number(value), variableKey);
}

function parseDecimalRepresentation(value) {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/iu.exec(value.toString());
  if (!match) throw new RangeError("數值無法轉換為十進位表示");
  const [, sign, integerDigits, fractionDigits = "", exponentText = "0"] = match;
  return { sign, integerDigits, fractionDigits, exponent: Number(exponentText) };
}

function sameKeys(left, right) {
  return left.length === right.length && left.every((key) => right.includes(key));
}

function isNearlyInteger(value) {
  return Math.abs(value - Math.round(value)) <= Number.EPSILON * Math.max(1, Math.abs(value)) * 8;
}

function exactDecimalDivide(numerator, denominator) {
  const left = decimalFraction(numerator);
  const right = decimalFraction(denominator);
  let quotientNumerator = left.numerator * right.denominator;
  let quotientDenominator = left.denominator * right.numerator;
  if (quotientDenominator === 0n) throw new RangeError("除數不得為零");
  if (quotientDenominator < 0n) {
    quotientNumerator *= -1n;
    quotientDenominator *= -1n;
  }
  const divisor = greatestCommonDivisor(quotientNumerator, quotientDenominator);
  quotientNumerator /= divisor;
  quotientDenominator /= divisor;

  let remaining = quotientDenominator;
  let powersOfTwo = 0;
  let powersOfFive = 0;
  while (remaining % 2n === 0n) {
    remaining /= 2n;
    powersOfTwo += 1;
  }
  while (remaining % 5n === 0n) {
    remaining /= 5n;
    powersOfFive += 1;
  }
  if (remaining !== 1n) return numerator / denominator;

  const scale = Math.max(powersOfTwo, powersOfFive);
  const scaledNumerator = quotientNumerator
    * 2n ** BigInt(scale - powersOfTwo)
    * 5n ** BigInt(scale - powersOfFive);
  const sign = scaledNumerator < 0n ? "-" : "";
  const digits = (scaledNumerator < 0n ? -scaledNumerator : scaledNumerator)
    .toString()
    .padStart(scale + 1, "0");
  const decimal = scale === 0
    ? digits
    : `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
  return Number(`${sign}${decimal}`);
}

function decimalFraction(value) {
  const { sign, integerDigits, fractionDigits, exponent } = parseDecimalRepresentation(value);
  let numerator = BigInt(`${integerDigits}${fractionDigits}`);
  if (sign === "-") numerator *= -1n;
  const decimalExponent = exponent - fractionDigits.length;
  if (decimalExponent >= 0) {
    return { numerator: numerator * 10n ** BigInt(decimalExponent), denominator: 1n };
  }
  return { numerator, denominator: 10n ** BigInt(-decimalExponent) };
}

function greatestCommonDivisor(left, right) {
  let a = left < 0n ? -left : left;
  let b = right < 0n ? -right : right;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}
