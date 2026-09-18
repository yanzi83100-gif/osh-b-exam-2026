import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { gzipSync } from "node:zlib";

import { selectFormalAcademicExam } from "../lib/exam-logic.mjs";
import { selectSkillQuestions } from "../lib/skill/selection.mjs";

const manifestUrl = new URL("../dist/client/.vite/manifest.json", import.meta.url);
const assetsUrl = new URL("../dist/client/", import.meta.url);

async function readManifest() {
  return JSON.parse(await readFile(manifestUrl, "utf8"));
}

async function readStaticClientGraph(entryKey) {
  const manifest = await readManifest();
  const visited = new Set();
  const files = [];
  const visit = async (key) => {
    if (visited.has(key)) return;
    visited.add(key);
    const entry = manifest[key];
    assert.ok(entry, `missing client manifest entry ${key}`);
    if (entry.file) files.push(await readFile(new URL(entry.file, assetsUrl)));
    for (const imported of entry.imports ?? []) await visit(imported);
  };
  await visit(entryKey);
  return Buffer.concat(files);
}

test("homepage client graph stays below 500 KB gzip and excludes authored question payloads", async () => {
  const graph = await readStaticClientGraph("app/ExamApp.tsx");
  const code = graph.toString("utf8");
  const gzipBytes = gzipSync(graph, { level: 9 }).byteLength;

  assert.ok(gzipBytes < 500_000, `homepage ExamApp static graph is ${gzipBytes} gzip bytes`);
  for (const sentinel of [
    "勞動基準法第2條第4款把平均工資定義為計算事由發生日前六個月",
    "SG-CONC-INT-001",
    "OFF-90009-10c9710ff0",
  ]) {
    assert.doesNotMatch(code, new RegExp(sentinel), `homepage leaked authored payload: ${sentinel}`);
  }
});

test("dynamic academic chunks assemble the official 80-question blueprint", async () => {
  const { academicChunkIds, loadOfficialAcademicQuestions } = await import("../lib/client-question-loader.mjs");
  assert.deepEqual(academicChunkIds, [
    "22200-wi01", "22200-wi02", "22200-wi03", "90006", "90007", "90008", "90009",
  ]);

  const official = await loadOfficialAcademicQuestions();
  assert.equal(official.length, 1328);
  const formal = selectFormalAcademicExam(official, { random: () => 0.42 });
  assert.equal(formal.length, 80);
  assert.equal(formal.filter((question) => question.type === "single").length, 60);
  assert.equal(formal.filter((question) => question.type === "multiple").length, 20);
});

test("dynamic law and skill paths preserve their complete pools and four problem types", async () => {
  const { loadCurrentLawQuestions, loadSkillPracticeQuestions } = await import("../lib/client-question-loader.mjs");
  const [law, skill] = await Promise.all([
    loadCurrentLawQuestions(),
    loadSkillPracticeQuestions(),
  ]);

  assert.equal(law.length, 20);
  assert.equal(skill.length, 393);
  for (const problemType of [
    "direct-substitution", "unit-conversion", "reverse-unknown", "cross-formula-integration",
  ]) {
    const selected = selectSkillQuestions(skill, {
      stage: "must-pass",
      domain: "all",
      problemType,
    }, { random: () => 0.42 });
    assert.ok(selected.length > 0, problemType);
    assert.equal(selected.every((question) => question.problemType === problemType), true, problemType);
  }
});

test("dynamic scenario and prediction paths preserve the complete new pools", async () => {
  const { loadPredictionQuestions, loadSkillScenarioQuestions } = await import("../lib/client-question-loader.mjs");
  const [predictions, scenarios] = await Promise.all([loadPredictionQuestions(), loadSkillScenarioQuestions()]);
  assert.equal(predictions.length, 100);
  assert.equal(scenarios.length, 100);
  assert.equal(predictions.every((question) => question.officialStatus === "non-official-prediction"), true);
  assert.equal(new Set(scenarios.map((question) => question.skillDomain)).size, 10);
});
