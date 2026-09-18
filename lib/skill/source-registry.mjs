const OCCUPATIONAL_INJURY_STATISTICS_SOURCE_ID = "osha-occupational-injury-statistics";
const PERMISSIBLE_EXPOSURE_SOURCE_ID = "mol-permissible-exposure-standards";
const FACILITIES_RULES_SOURCE_ID = "mol-occupational-safety-health-facilities-rules";
const HEAT_REST_STANDARD_SOURCE_ID = "mol-high-temperature-work-rest-standard";
const NIOSH_VENTILATION_FAQ_SOURCE_ID = "niosh-ventilation-faq";
const OSHA_VENTILATION_OTM_SOURCE_ID = "us-osha-ventilation-technical-manual";
const OSHA_RISK_GUIDE_SOURCE_ID = "taiwan-osha-risk-assessment-guide";
const OSHA_DIRECT_READING_OTM_SOURCE_ID = "us-osha-direct-reading-otm";
const NIOSH_CONVERSION_CALCULATOR_SOURCE_ID = "niosh-oeb-conversion-calculator";

export const occupationalInjuryStatisticsLocators = Object.freeze({
  fr: "各行業總合傷害指數表附註：失能傷害頻率（FR）公式",
  sr: "各行業總合傷害指數表附註：失能傷害嚴重率（SR）公式",
  index: "各行業總合傷害指數表附註：總合傷害指數公式",
  "fr-reverse": "各行業總合傷害指數表附註：失能傷害頻率（FR）公式",
  "sr-reverse": "各行業總合傷害指數表附註：失能傷害嚴重率（SR）公式",
});

export const exposureNoiseHeatLocators = Object.freeze({
  mixedExposure: "第9條：二種以上有害物相加效應Σ(Ci/Ti)，總和大於1即超出容許濃度",
  noiseDose: "第300條第1款第1目至第3目及附表：音壓級與工作日容許暴露時間表、多音壓級暴露時間比值總和與5分貝交換率",
  wbgt: "第3條第1項第1款、第2款及第2項：有日曬、無日曬及時量平均WBGT公式",
});

export const ventilationRiskConcentrationLocators = Object.freeze({
  dilutionVentilation: "Ventilation FAQs，FAQ 7 Example 1：ACH = [Q × 60] / room volume；air change 與 60-minute ACH 定義",
  localExhaust: "Section III, Chapter 3，Measurements item 1及Appendix III:3-2 Glossary：Area (A)、Slot Velocity (Vs = Q/A)、Volume Flow Rate (Q)",
  riskMatrix: "風險評估技術指引第1頁：指引方法並非唯一；第3至4頁：風險為嚴重度與可能性之組合、事業單位可自行設計等級基準及控制優先順序",
  percentPpm: "Section II, Chapter 3，Direct-reading instruments：1 percent = 10,000 ppm",
  ppmMass: "Conversion Calculator，mg/m³ to ppm or ppm to mg/m³：25°C、1 atm；X ppm = Y mg/m³ × 24.45 / molecular weight",
});

export const skillSourceRegistry = Object.freeze({
  [OCCUPATIONAL_INJURY_STATISTICS_SOURCE_ID]: Object.freeze({
    id: OCCUPATIONAL_INJURY_STATISTICS_SOURCE_ID,
    title: "勞動部職業安全衛生署：各行業總合傷害指數",
    url: "https://osha-performance.osha.gov.tw/common/Download.ashx?id=36&t=download",
    version: "公式查核版 2026-08-19",
    checkedAt: "2026-08-19",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([...new Set(Object.values(occupationalInjuryStatisticsLocators))]),
  }),
  [PERMISSIBLE_EXPOSURE_SOURCE_ID]: Object.freeze({
    id: PERMISSIBLE_EXPOSURE_SOURCE_ID,
    title: "勞動部：勞工作業場所容許暴露標準",
    url: "https://laws.mol.gov.tw/FLAW/FLAWDOC01.aspx?flno=9&id=FL015016",
    version: "民國114年4月11日修正；第9條現行版",
    checkedAt: "2026-08-22",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([exposureNoiseHeatLocators.mixedExposure]),
  }),
  [FACILITIES_RULES_SOURCE_ID]: Object.freeze({
    id: FACILITIES_RULES_SOURCE_ID,
    title: "勞動部：職業安全衛生設施規則",
    url: "https://laws.mol.gov.tw/FLAW/FLAWDOC01.aspx?flno=300&id=FL015021",
    version: "民國115年6月30日修正；第300條現行版",
    checkedAt: "2026-08-22",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([exposureNoiseHeatLocators.noiseDose]),
  }),
  [HEAT_REST_STANDARD_SOURCE_ID]: Object.freeze({
    id: HEAT_REST_STANDARD_SOURCE_ID,
    title: "勞動部：高溫作業勞工作息時間標準",
    url: "https://laws.mol.gov.tw/FLAW/FLAWDOC01.aspx?flno=3&id=FL015019",
    version: "民國103年7月1日修正；第3條現行版",
    checkedAt: "2026-08-22",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([exposureNoiseHeatLocators.wbgt]),
  }),
  [NIOSH_VENTILATION_FAQ_SOURCE_ID]: Object.freeze({
    id: NIOSH_VENTILATION_FAQ_SOURCE_ID,
    title: "NIOSH：Ventilation FAQs",
    url: "https://www.cdc.gov/niosh/ventilation/faq/index.html",
    version: "現行線上版；2026-08-22查核",
    checkedAt: "2026-08-22",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([ventilationRiskConcentrationLocators.dilutionVentilation]),
  }),
  [OSHA_VENTILATION_OTM_SOURCE_ID]: Object.freeze({
    id: OSHA_VENTILATION_OTM_SOURCE_ID,
    title: "U.S. OSHA Technical Manual, Section III, Chapter 3: Ventilation Investigation",
    url: "https://www.osha.gov/otm/section-3-health-hazards/chapter-3",
    version: "現行線上版；2026-08-22查核",
    checkedAt: "2026-08-22",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([ventilationRiskConcentrationLocators.localExhaust]),
  }),
  [OSHA_RISK_GUIDE_SOURCE_ID]: Object.freeze({
    id: OSHA_RISK_GUIDE_SOURCE_ID,
    title: "勞動部職業安全衛生署：風險評估技術指引",
    url: "https://www.osha.gov.tw/media/v3rpumbj/%E9%A2%A8%E9%9A%AA%E8%A9%95%E4%BC%B0%E6%8A%80%E8%A1%93%E6%8C%87%E5%BC%95.pdf",
    version: "104年12月4日修正版；2026-08-22查核",
    checkedAt: "2026-08-22",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([ventilationRiskConcentrationLocators.riskMatrix]),
  }),
  [OSHA_DIRECT_READING_OTM_SOURCE_ID]: Object.freeze({
    id: OSHA_DIRECT_READING_OTM_SOURCE_ID,
    title: "U.S. OSHA Technical Manual, Section II, Chapter 3: Technical Equipment",
    url: "https://www.osha.gov/otm/section-2-health-hazards/chapter-3",
    version: "現行線上版；2026-08-22查核",
    checkedAt: "2026-08-22",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([ventilationRiskConcentrationLocators.percentPpm]),
  }),
  [NIOSH_CONVERSION_CALCULATOR_SOURCE_ID]: Object.freeze({
    id: NIOSH_CONVERSION_CALCULATOR_SOURCE_ID,
    title: "NIOSH Occupational Exposure Banding e-Tool：Conversion Calculator",
    url: "https://wwwn.cdc.gov/Niosh-oeb/Resource/Calculator",
    version: "2021-09-21更新；2026-08-22查核",
    checkedAt: "2026-08-22",
    grade: "A",
    primaryOfficial: true,
    locators: Object.freeze([ventilationRiskConcentrationLocators.ppmMass]),
  }),
});

export function sourceRefForOccupationalInjuryFormula(formulaKey) {
  const locator = occupationalInjuryStatisticsLocators[formulaKey];
  if (!locator) throw new Error(`未知職災統計公式來源：${formulaKey}`);
  return Object.freeze({ sourceId: OCCUPATIONAL_INJURY_STATISTICS_SOURCE_ID, locator });
}

export function sourceRefForExposureNoiseHeatDomain(domain) {
  const refs = {
    "mixed-exposure": { sourceId: PERMISSIBLE_EXPOSURE_SOURCE_ID, locator: exposureNoiseHeatLocators.mixedExposure },
    "noise-dose": { sourceId: FACILITIES_RULES_SOURCE_ID, locator: exposureNoiseHeatLocators.noiseDose },
    wbgt: { sourceId: HEAT_REST_STANDARD_SOURCE_ID, locator: exposureNoiseHeatLocators.wbgt },
  };
  const ref = refs[domain];
  if (!ref) throw new Error(`未知暴露、噪音或WBGT來源領域：${domain}`);
  return Object.freeze({ ...ref });
}

export function sourceRefsForVentilationRiskConcentrationFormula(formulaKey) {
  const dilutionKeys = new Set([
    "ventilation-ach",
    "ventilation-ach-m3s",
    "ventilation-volume-reverse",
    "ventilation-integrated",
  ]);
  const localExhaustKeys = new Set([
    "local-exhaust-rectangular",
    "local-exhaust-rectangular-cm",
    "local-exhaust-velocity-reverse",
    "local-exhaust-circular-integrated",
  ]);
  const riskKeys = new Set([
    "risk-score",
    "risk-score-percent",
    "risk-severity-reverse",
    "risk-priority-integrated",
  ]);
  const concentrationPercentKeys = new Set([
    "concentration-percent-to-ppm",
    "concentration-ppm-to-percent",
  ]);
  const concentrationMassKeys = new Set(["concentration-ppm-to-mgm3"]);

  if (dilutionKeys.has(formulaKey)) {
    return Object.freeze([{ sourceId: NIOSH_VENTILATION_FAQ_SOURCE_ID, locator: ventilationRiskConcentrationLocators.dilutionVentilation }]);
  }
  if (localExhaustKeys.has(formulaKey)) {
    return Object.freeze([{ sourceId: OSHA_VENTILATION_OTM_SOURCE_ID, locator: ventilationRiskConcentrationLocators.localExhaust }]);
  }
  if (riskKeys.has(formulaKey)) {
    return Object.freeze([{ sourceId: OSHA_RISK_GUIDE_SOURCE_ID, locator: ventilationRiskConcentrationLocators.riskMatrix }]);
  }
  if (concentrationPercentKeys.has(formulaKey)) {
    return Object.freeze([{ sourceId: OSHA_DIRECT_READING_OTM_SOURCE_ID, locator: ventilationRiskConcentrationLocators.percentPpm }]);
  }
  if (concentrationMassKeys.has(formulaKey)) {
    return Object.freeze([{ sourceId: NIOSH_CONVERSION_CALCULATOR_SOURCE_ID, locator: ventilationRiskConcentrationLocators.ppmMass }]);
  }
  if (formulaKey === "concentration-integrated") {
    return Object.freeze([
      { sourceId: OSHA_DIRECT_READING_OTM_SOURCE_ID, locator: ventilationRiskConcentrationLocators.percentPpm },
      { sourceId: NIOSH_CONVERSION_CALCULATOR_SOURCE_ID, locator: ventilationRiskConcentrationLocators.ppmMass },
    ]);
  }
  throw new Error(`未知通風、風險或濃度公式來源：${formulaKey}`);
}
