import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

import { academicExplanationSummary, questionBankSummary, skillPracticeQuestions } from "../lib/questions.mjs";
import { skillFormulaDefinitions } from "../lib/skill/formulas.mjs";
import { skillSourceRegistry } from "../lib/skill/source-registry.mjs";

test("offline exam is a self-contained single HTML file", async () => {
  const html = await readFile(new URL("../public/osh-b-offline.html", import.meta.url), "utf8");
  assert.match(html, /職安乙級單機封閉版/);
  assert.match(html, /80 題學科模擬/);
  assert.match(html, /新手學科 20 題即時解答/);
  assert.match(html, /2026 猜題 100 題/);
  assert.match(html, /術科非計算情境 100 題/);
  assert.match(html, /2017–2026 十年資料索引/);
  assert.match(html, /確認本題/);
  assert.match(html, /不保證命中/);
  assert.match(html, /非保密原題/);
  for (const label of ["新手期術科", "穩定期術科", "必考取期術科"]) {
    assert.match(html, new RegExp(label));
  }
  assert.match(html, /1328<\/strong><span>題官方學科參考資料/);
  assert.match(html, new RegExp(`${questionBankSummary.skillRecalculable}<\\/strong><span>題可重算術科公式練習`));
  assert.doesNotMatch(html, /393<\/strong><span>題可重算術科公式練習/);
  assert.match(html, new RegExp(`${academicExplanationSummary.fullV2}<\\/strong><span>題完整解析`));
  assert.match(html, new RegExp(`${academicExplanationSummary.incomplete}<\\/strong><span>題待補解析`));
  assert.match(html, new RegExp(`${academicExplanationSummary.conflicts["reviewed-conflict"] ?? 0}<\\/strong><span>題修法題`));
  for (const label of ["正解理由", "選項逐項判讀", "官方依據", "核心考點", "應考提示"]) {
    assert.match(html, new RegExp(label), `missing structured label: ${label}`);
  }
  for (const filter of ["全部", "答錯", "修法題", "解析完整"]) {
    assert.match(html, new RegExp(filter), `missing result filter: ${filter}`);
  }
  assert.match(html, /舊答案標準/);
  assert.match(html, /新法修改/);
  assert.match(html, /職業安全衛生法/);
  assert.match(html, /第\d+條/);
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /<link[^>]+rel=["']stylesheet/i);
  assert.doesNotMatch(html, /url\(["']?https?:/i);
  assert.match(html, /gradable!==false/);
  const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(inlineScripts.length, 1);
  assert.match(inlineScripts[0][1], /function isExplanationComplete\(/);
  assert.match(inlineScripts[0][1], /function isLawReviewQuestion\(/);
  assert.match(inlineScripts[0][1], /function getExplanationCompletion\(/);
  assert.match(inlineScripts[0][1], /reviewFilter==="conflict"\?items\.filter\(item=>isLawReviewQuestion\(item\.q\)\)/);
  assert.match(inlineScripts[0][1], /reviewFilter==="full"\?items\.filter\(item=>isExplanationComplete\(item\.q\)\)/);
  assert.match(inlineScripts[0][1], /completion=getExplanationCompletion\(q\)/);
  assert.match(inlineScripts[0][1], /Number\.EPSILON/);
  assert.match(inlineScripts[0][1], /BANK\.prediction/);
  assert.match(inlineScripts[0][1], /BANK\.scenarios/);
  assert.match(inlineScripts[0][1], /confirmedIds/);
  assert.doesNotThrow(() => new vm.Script(inlineScripts[0][1]));
});

test("offline skill UI matches the online six-section, filter, and source contract", async () => {
  const html = await readFile(new URL("../public/osh-b-offline.html", import.meta.url), "utf8");
  const sample = skillPracticeQuestions.find((question) => question.id === "SG-CONC-INT-001");
  assert.ok(sample);
  const definition = skillFormulaDefinitions[sample.formulaKey];

  assert.match(html, /術科練習篩選/);
  assert.match(html, new RegExp(`術科已驗證[\\s\\S]{0,60}${questionBankSummary.skillVerified}[\\s\\S]{0,80}其中[\\s\\S]{0,30}${questionBankSummary.skillRecalculable}[\\s\\S]{0,30}可重算`));
  for (const label of ["混合暴露", "噪音劑量", "WBGT", "稀釋通風", "局部排氣", "風險矩陣", "濃度換算"]) {
    assert.match(html, new RegExp(label), `missing offline skill domain filter: ${label}`);
  }
  for (const label of ["直接代入", "單位換算", "反求未知數", "跨公式整合"]) {
    assert.match(html, new RegExp(label), `missing offline skill problem-type filter: ${label}`);
  }
  for (const label of ["公式卡", "解題步驟", "驗算", "快解提示", "失分警報", "官方依據"]) {
    assert.match(html, new RegExp(label), `missing offline skill solution label: ${label}`);
  }
  assert.match(html, new RegExp(`${sample.answerDisplay}${definition.resultUnit.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}`));
  for (const ref of sample.sourceRefs) {
    const source = skillSourceRegistry[ref.sourceId];
    assert.match(html, new RegExp(source.title.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")), ref.sourceId);
    assert.match(html, new RegExp(ref.locator.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")), ref.sourceId);
  }
  assert.match(html, /function renderSkillSolution\(/);
  assert.match(html, /function refreshSkillControls\(/);
  assert.match(html, /id="review-domain"[^>]*>[\s\S]*?<option value="occupational-injury-statistics">職災統計<\/option>/);
  assert.match(html, /id="review-type"[^>]*>[\s\S]*?<option value="unit-conversion">單位換算<\/option>/);
  assert.match(html, /<details|node\("details","skill-solution-panel"\)/);
  assert.match(html, /\$\("result-skill-filters"\)\.style\.display=mode==="skill"\?"":"none"/);
  assert.match(html, /\.skill-solution-body\{[^}]*content-visibility:auto/);
  assert.match(html, /@media\(max-width:680px\)[\s\S]*\.skill-solution-panel/);
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /<link[^>]+rel=["']stylesheet/i);
  assert.doesNotMatch(html, /url\(["']?https?:/i);
});
