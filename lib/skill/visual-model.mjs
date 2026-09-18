const VISUALS = {
  "occupational-injury-statistics": ["事故或損失", "相同工時基準", "比較指標"],
  "mixed-exposure": ["各物質濃度", "各自除以容許值", "比值相加"],
  "noise-dose": ["實際暴露時間", "容許暴露時間", "噪音劑量"],
  wbgt: ["選日曬條件", "溫度乘權重", "WBGT"],
  "dilution-ventilation": ["空間體積", "換氣風量", "每小時換氣次數"],
  "local-exhaust": ["管道截面積", "風速", "風量 Q＝V×A"],
  "risk-matrix": ["可能性 L", "嚴重度 S", "風險值 R"],
  "concentration-conversion": ["原濃度單位", "套用換算倍率", "目標濃度單位"],
};

export function buildSkillVisualModel(question) {
  const labels = VISUALS[question?.skillDomain];
  if (!labels || !question.formulaCard) throw new TypeError("需要完整且可重算的術科題目");
  const nodes = labels.map((label, index) => ({ id: `n${index + 1}`, label, x: 70 + index * 150, y: index === 1 ? 72 : 118 }));
  const links = nodes.slice(1).map((node, index) => ({ from: nodes[index].id, to: node.id, label: index === 0 ? "先整理" : "再計算" }));
  return {
    kind: question.skillDomain,
    title: `${labels[0]} → ${labels.at(-1)}`,
    description: `依「${question.formulaCard.expression}」把題目條件逐步轉成答案。`,
    nodes,
    links,
  };
}

export function validateSkillVisualModel(question, model) {
  const errors = [];
  if (!model || model.kind !== question.skillDomain || !VISUALS[model.kind]) errors.push("kind");
  if (typeof model?.title !== "string" || model.title.trim() === "") errors.push("title");
  if (!Array.isArray(model?.nodes) || model.nodes.length < 2) errors.push("nodes");
  if (!Array.isArray(model?.links) || model.links.length < 1) errors.push("links");
  if (model?.nodes?.some((node) => !Number.isFinite(node.x) || !Number.isFinite(node.y) || typeof node.label !== "string")) errors.push("coordinates");
  if (model?.links?.some((link) => !model.nodes.some((node) => node.id === link.from) || !model.nodes.some((node) => node.id === link.to))) errors.push("link-target");
  return errors;
}

