import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

import { skillPracticeQuestions } from "../lib/questions.mjs";
import {
  getSkillDrawSummary,
  getSkillQuestionPool,
  isSkillCombinationAvailable,
  selectSkillQuestions,
  skillDomainOptions,
  skillProblemTypeOptions,
  skillStageOptions,
} from "../lib/skill/selection.mjs";

const stages = skillStageOptions.map(([value]) => value);
const domains = ["all", ...skillDomainOptions.map(([value]) => value)];
const problemTypes = ["all", ...skillProblemTypeOptions.map(([value]) => value)];

function expectedPool({ stage, domain, problemType }) {
  return skillPracticeQuestions.filter((question) => (
    Boolean(question.formulaKey)
    && question.status === "verified"
    && question.gradable !== false
    && !String(question.gradingStatus ?? "").startsWith("excluded-")
    && question.lawReviewStatus !== "pending-2026"
    && question.exam === "skill"
    && (stage === "must-pass" || question.stage === stage)
    && (domain === "all" || question.skillDomain === domain)
    && (problemType === "all" || question.problemType === problemType)
  ));
}

function fakeElement() {
  return {
    appendChild() {},
    classList: { add() {}, toggle() {} },
    disabled: false,
    innerHTML: "",
    options: [],
    setAttribute() {},
    style: {},
    textContent: "",
    value: "",
  };
}

async function createOfflineRuntime() {
  const html = await readFile(new URL("../public/osh-b-offline.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/giu)];
  assert.equal(scripts.length, 1);
  const elements = new Map();
  const optionValues = new Map([
    ["home-domain", domains],
    ["home-type", problemTypes],
  ]);
  const getElement = (id) => {
    if (!elements.has(id)) {
      const element = fakeElement();
      if (optionValues.has(id)) {
        element.value = "all";
        element.options = optionValues.get(id).map((value) => ({ value, disabled: false }));
      }
      elements.set(id, element);
    }
    return elements.get(id);
  };
  const context = vm.createContext({
    clearInterval() {},
    document: {
      createElement: fakeElement,
      getElementById: getElement,
      querySelectorAll() { return []; },
    },
    localStorage: { getItem() { return null; }, setItem() {} },
    scrollTo() {},
    setInterval() { return 1; },
  }, { codeGeneration: { strings: false, wasm: false } });
  new vm.Script(scripts[0][1]).runInContext(context, { timeout: 5_000 });
  return context;
}

function readOfflineValue(context, expression) {
  return JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, context, { timeout: 5_000 }));
}

test("all 135 stage/domain/type pools filter before drawing and never overstate ten", () => {
  let visited = 0;
  for (const stage of stages) {
    for (const domain of domains) {
      for (const problemType of problemTypes) {
        visited += 1;
        const selection = { stage, domain, problemType };
        const expected = expectedPool(selection);
        const actual = getSkillQuestionPool(skillPracticeQuestions, selection);
        const summary = getSkillDrawSummary(skillPracticeQuestions, selection);
        const drawn = selectSkillQuestions(skillPracticeQuestions, selection, { random: () => 0.42 });

        assert.deepEqual(actual.map(({ id }) => id), expected.map(({ id }) => id), JSON.stringify(selection));
        assert.deepEqual(summary, {
          availableCount: expected.length,
          drawCount: Math.min(10, expected.length),
          enabled: expected.length > 0,
        }, JSON.stringify(selection));
        assert.equal(drawn.length, Math.min(10, expected.length), JSON.stringify(selection));
        assert.equal(new Set(drawn.map(({ id }) => id)).size, drawn.length, JSON.stringify(selection));
        assert.equal(drawn.every((question) => expected.some(({ id }) => id === question.id)), true, JSON.stringify(selection));
      }
    }
  }
  assert.equal(visited, 135);
});

test("cascading availability removes stats by unit-conversion and disables zero stages", () => {
  assert.equal(isSkillCombinationAvailable(skillPracticeQuestions, {
    domain: "occupational-injury-statistics",
    problemType: "unit-conversion",
  }), false);

  for (const stage of stages) {
    assert.deepEqual(getSkillDrawSummary(skillPracticeQuestions, {
      stage,
      domain: "occupational-injury-statistics",
      problemType: "unit-conversion",
    }), { availableCount: 0, drawCount: 0, enabled: false }, stage);
  }

  assert.deepEqual(getSkillDrawSummary(skillPracticeQuestions, {
    stage: "must-pass",
    domain: "mixed-exposure",
    problemType: "cross-formula-integration",
  }), { availableCount: 5, drawCount: 5, enabled: true });
});

test("offline executes the same 135 pools, counts, and deterministic draws as online", async () => {
  const context = await createOfflineRuntime();
  for (const stage of stages) {
    for (const domain of domains) {
      for (const problemType of problemTypes) {
        const selection = { stage, domain, problemType };
        const serialized = JSON.stringify(selection);
        const offlinePoolIds = readOfflineValue(context, `getSkillQuestionPool(BANK.skill,${serialized}).map(question=>question.id)`);
        const offlineSummary = readOfflineValue(context, `getSkillDrawSummary(BANK.skill,${serialized})`);
        const offlineDrawIds = readOfflineValue(context, `selectSkillQuestions(BANK.skill,${serialized},{random:()=>0.42}).map(question=>question.id)`);
        const onlinePoolIds = getSkillQuestionPool(skillPracticeQuestions, selection).map(({ id }) => id);
        const onlineSummary = getSkillDrawSummary(skillPracticeQuestions, selection);
        const onlineDrawIds = selectSkillQuestions(skillPracticeQuestions, selection, { random: () => 0.42 }).map(({ id }) => id);

        assert.deepEqual(offlinePoolIds, onlinePoolIds, `pool ${serialized}`);
        assert.deepEqual(offlineSummary, onlineSummary, `summary ${serialized}`);
        assert.deepEqual(offlineDrawIds, onlineDrawIds, `draw ${serialized}`);
      }
    }
  }
});

test("offline cascades options, labels five-question draws, and safely rejects an empty pool", async () => {
  const context = await createOfflineRuntime();

  const statsUnitDisabled = readOfflineValue(context, `(
    $("home-domain").value="occupational-injury-statistics",
    $("home-type").value="all",
    refreshSkillControls(),
    $("home-type").options.find(option=>option.value==="unit-conversion").disabled
  )`);
  assert.equal(statsUnitDisabled, true);

  const integratedState = readOfflineValue(context, `(
    $("home-domain").value="mixed-exposure",
    $("home-type").value="cross-formula-integration",
    refreshSkillControls(),
    [
      [$("skill-beginner").disabled,$("skill-beginner").textContent],
      [$("skill-stable").disabled,$("skill-stable").textContent],
      [$("skill-must-pass").disabled,$("skill-must-pass").textContent]
    ]
  )`);
  assert.deepEqual(integratedState, [
    [true, "新手期術科（0 題）"],
    [true, "穩定期術科（0 題）"],
    [false, "必考取期術科（5 題）"],
  ]);

  assert.doesNotThrow(() => vm.runInContext(`
    $("home-domain").value="occupational-injury-statistics";
    $("home-type").value="unit-conversion";
    start("skill","beginner");
  `, context, { timeout: 5_000 }));
  assert.equal(readOfflineValue(context, "questions.length"), 0);

  const fiveQuestionRun = readOfflineValue(context, `(
    $("home-domain").value="mixed-exposure",
    $("home-type").value="cross-formula-integration",
    start("skill","must-pass"),
    [questions.length,$("mode").textContent]
  )`);
  assert.deepEqual(fiveQuestionRun, [5, "術科公式 5 題練習"]);
});
