import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

import { academicExplanationSummary, questionBankSummary, skillPracticeQuestions } from "../lib/questions.mjs";
import { skillFormulaDefinitions } from "../lib/skill/formulas.mjs";
import { skillSourceRegistry } from "../lib/skill/source-registry.mjs";

const developmentPreviewMeta =
  /<meta(?=[^>]*\bname=["']codex-preview["'])(?=[^>]*\bcontent=["']development["'])[^>]*>/i;

test("renders the exam system identity and entry point", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  const response = await worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("content-type") ?? "",
    /^text\/html\b/i,
  );
  const html = (await response.text()).replaceAll(/<!--[\s\S]*?-->/g, "");
  assert.match(html, developmentPreviewMeta);
  assert.match(html, /2026 職安乙級必考取訓練系統/);
  assert.match(html, /非官方模擬系統/);
  assert.match(html, /開始新手訓練/);
  assert.match(html, /80 題全真模擬/);
  assert.match(html, /官方及格 60/);
  assert.match(html, /安全目標/);
  assert.match(html, /官方學科參考題/);
  assert.match(html, /2026 法規衝突雷達/);
  assert.match(html, /2026-07-01[\s\S]{0,40}已施行/);
  assert.match(html, /2028-07-01[\s\S]{0,40}尚未施行/);
  assert.match(html, /官方考古／參考題保留原公布答案/);
  assert.match(html, /6題官方刪題維持不計分/);
  assert.match(html, /2026猜題100題/);
  assert.match(html, /術科非計算100題/);
  assert.match(html, /2017–2026 資料索引/);
  assert.match(html, /術科算法庫/);
  assert.match(html, new RegExp(`${questionBankSummary.skillRecalculable}[\\s\\S]{0,20}題可重算的公式練習`));
  assert.doesNotMatch(html, new RegExp(`${questionBankSummary.skillVerified}[\\s\\S]{0,20}題可重算的公式練習`));
  assert.match(html, /不冒充保密術科原題/);
  assert.match(html, /下載單機版 HTML/);
  const mobileOfflineLink = html.match(
    /<a[^>]*href=["']\/osh-b-offline\.html["'][^>]*>手機離線版（Safari 開啟）<\/a>/,
  )?.[0];
  assert.ok(mobileOfflineLink);
  assert.doesNotMatch(mobileOfflineLink, /\sdownload(?:=|\s|>)/);
  assert.match(html, /2026 新法 20 題專練/);
  assert.match(html, new RegExp(`完整解析題[\\s\\S]{0,180}${academicExplanationSummary.fullV2}`));
  assert.match(html, new RegExp(`待補解析[\\s\\S]{0,180}${academicExplanationSummary.incomplete}`));
  assert.match(html, new RegExp(`修法題[\\s\\S]{0,180}${academicExplanationSummary.conflicts["reviewed-conflict"] ?? 0}`));
  assert.doesNotMatch(html, /120 分鐘/);
  assert.doesNotMatch(html, /把考場的不確定/);
  assert.doesNotMatch(html, /練成穩定得分/);
  assert.doesNotMatch(html, /不是刷過一次/);
  assert.doesNotMatch(html, /把失分風險逐輪壓低/);
});

test("ships structured review labels and derived result filters in the browser artifact", async () => {
  const assetsUrl = new URL("../dist/client/assets/", import.meta.url);
  const assetNames = await readdir(assetsUrl);
  const clientCode = (await Promise.all(
    assetNames
      .filter((name) => name.startsWith("ExamApp-") && name.endsWith(".js"))
      .map((name) => readFile(new URL(name, assetsUrl), "utf8")),
  )).join("\n");

  for (const label of ["正解理由", "選項逐項判讀", "官方依據", "核心考點", "應考提示"]) {
    assert.match(clientCode, new RegExp(label), `missing structured label: ${label}`);
  }
  for (const filter of ["全部", "答錯", "修法題", "解析完整"]) {
    assert.match(clientCode, new RegExp(filter), `missing result filter: ${filter}`);
  }
  assert.match(clientCode, /<details|details/);
});

test("renders honest skill inventory and all seven new domain and four problem-type filters", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `skill-filters-${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  const response = await worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  const html = (await response.text()).replaceAll(/<!--[\s\S]*?-->/g, "");

  assert.match(html, /術科練習篩選/);
  assert.match(html, new RegExp(`術科已驗證 ${questionBankSummary.skillVerified} 題；其中 ${questionBankSummary.skillRecalculable} 題具完整公式契約、可由顯示題值重算`));
  for (const label of ["混合暴露", "噪音劑量", "WBGT", "稀釋通風", "局部排氣", "風險矩陣", "濃度換算"]) {
    assert.match(html, new RegExp(label), `missing home skill domain filter: ${label}`);
  }
  for (const label of ["直接代入", "單位換算", "反求未知數", "跨公式整合"]) {
    assert.match(html, new RegExp(label), `missing home skill problem-type filter: ${label}`);
  }
  assert.match(html, /目前題池 390 題 · 必考取期本輪抽 10 題/);
  assert.match(html, /術科計算（10 題）/);
});

test("ships a six-section skill solution with answer-unit and canonical source parity", async () => {
  const assetsUrl = new URL("../dist/client/assets/", import.meta.url);
  const assetNames = await readdir(assetsUrl);
  const clientCode = (await Promise.all(
    assetNames
      .filter((name) => name.startsWith("ExamApp-") && name.endsWith(".js"))
      .map((name) => readFile(new URL(name, assetsUrl), "utf8")),
  )).join("\n");
  const css = (await Promise.all(
    assetNames
      .filter((name) => name.endsWith(".css"))
      .map((name) => readFile(new URL(name, assetsUrl), "utf8")),
  )).join("\n");
  const sample = skillPracticeQuestions.find((question) => question.id === "SG-CONC-INT-001");
  assert.ok(sample);
  const definition = skillFormulaDefinitions[sample.formulaKey];

  for (const label of ["公式卡", "解題步驟", "驗算", "快解提示", "失分警報", "官方依據"]) {
    assert.match(clientCode, new RegExp(label), `missing skill solution label: ${label}`);
  }
  assert.match(clientCode, new RegExp(definition.resultUnit.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")));
  assert.match(clientCode, /answerDisplay/);
  for (const ref of sample.sourceRefs) {
    const source = skillSourceRegistry[ref.sourceId];
    assert.match(clientCode, new RegExp(source.title.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")), ref.sourceId);
    assert.match(clientCode, new RegExp(ref.locator.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")), ref.sourceId);
  }
  assert.match(clientCode, /skill-solution-panel/);
  assert.match(clientCode, /details/);
  assert.match(css, /\.skill-solution-body[^}]*content-visibility:auto/);
  assert.match(css, /@media\s*\((?:max-width:680px|width<=680px)\)[\s\S]*\.skill-solution-panel/);
});
