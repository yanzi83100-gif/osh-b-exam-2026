const DOMAIN_COPY = {
  "occupational-injury-statistics": {
    plainMeaning: "把事故次數或損失日數，換算成相同工時基準，才能公平比較不同規模的工作場所。",
    analogy: "像把不同班級的錯題數都換成每一百人的比例後再比較。",
  },
  "mixed-exposure": {
    plainMeaning: "每種化學物先算用了容許量的幾成，再把各成相加；總和超過一代表整體超標。",
    analogy: "像多人一起分一個容量為一的杯子，合計裝超過杯口就是超標。",
  },
  "noise-dose": {
    plainMeaning: "先看這個音量最多能待多久，再比較實際停留時間占容許時間的比例。",
    analogy: "像手機電量有固定額度，待得越久就消耗越多百分比。",
  },
  wbgt: {
    plainMeaning: "依有沒有日曬選對公式，再把濕球、黑球與乾球溫度按權重合成熱負荷指標。",
    analogy: "像不同科目按不同權重計算總成績，不能把係數互換。",
  },
  "dilution-ventilation": {
    plainMeaning: "用送入或排出的空氣量，判斷整個空間一小時大約能換幾次空氣。",
    analogy: "像用水流量與水桶容量，估算一小時能把水桶換滿幾次。",
  },
  "local-exhaust": {
    plainMeaning: "風量等於風速乘上管道截面積；先把尺寸換成公尺，再算空氣通過的體積。",
    analogy: "像道路每秒通過的車流，取決於車速與道路寬度。",
  },
  "risk-matrix": {
    plainMeaning: "依題目指定的公司尺度，把發生可能性與後果嚴重度相乘，作為控制優先順序。",
    analogy: "像同時看事情多常發生、發生後多嚴重，兩者都高就先處理。",
  },
  "concentration-conversion": {
    plainMeaning: "辨認百分比、ppm與mg/m³是哪一種表示法，再依題目條件換成同一種濃度單位。",
    analogy: "像把公里、公里數百分比與公尺換成同一單位後才能比較。",
  },
};

export function buildSkillBeginnerExplanation(question) {
  if (!question || !DOMAIN_COPY[question.skillDomain] || !question.formulaCard || !Array.isArray(question.solutionSteps)) {
    throw new TypeError("需要完整且可重算的術科題目");
  }
  const copy = DOMAIN_COPY[question.skillDomain];
  const givenFacts = Object.entries(question.formulaCard.variables).map(([key, value]) => ({
    key,
    value,
    unit: question.formulaCard.variableUnits[key] ?? "",
  }));
  return {
    domain: question.skillDomain,
    plainMeaning: copy.plainMeaning,
    analogy: copy.analogy,
    givenFacts,
    formulaIdentity: question.formulaKey,
    formula: question.formulaCard.expression,
    slowSteps: question.solutionSteps.map((step) => ({ ...step })),
    finalAnswer: question.answerDisplay,
  };
}

export function validateSkillBeginnerExplanation(question, explanation) {
  const errors = [];
  if (!explanation || explanation.domain !== question.skillDomain) errors.push("domain");
  if (typeof explanation?.plainMeaning !== "string" || explanation.plainMeaning.length < 20) errors.push("plainMeaning");
  if (typeof explanation?.analogy !== "string" || explanation.analogy.length < 12) errors.push("analogy");
  if (explanation?.formulaIdentity !== question.formulaKey || explanation?.formula !== question.formulaCard?.expression) errors.push("formula");
  if (JSON.stringify(explanation?.slowSteps) !== JSON.stringify(question.solutionSteps)) errors.push("slowSteps");
  const expectedFacts = Object.entries(question.formulaCard?.variables ?? {}).map(([key, value]) => ({ key, value, unit: question.formulaCard.variableUnits[key] ?? "" }));
  if (JSON.stringify(explanation?.givenFacts) !== JSON.stringify(expectedFacts)) errors.push("givenFacts");
  if (explanation?.finalAnswer !== question.answerDisplay) errors.push("finalAnswer");
  return errors;
}

