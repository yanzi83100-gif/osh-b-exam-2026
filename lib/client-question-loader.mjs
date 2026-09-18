export const academicChunkIds = [
  "22200-wi01",
  "22200-wi02",
  "22200-wi03",
  "90006",
  "90007",
  "90008",
  "90009",
];

const academicChunkLoaders = {
  "22200-wi01": () => import("../.generated/client-question-chunks/academic-22200-wi01.mjs"),
  "22200-wi02": () => import("../.generated/client-question-chunks/academic-22200-wi02.mjs"),
  "22200-wi03": () => import("../.generated/client-question-chunks/academic-22200-wi03.mjs"),
  "90006": () => import("../.generated/client-question-chunks/academic-90006.mjs"),
  "90007": () => import("../.generated/client-question-chunks/academic-90007.mjs"),
  "90008": () => import("../.generated/client-question-chunks/academic-90008.mjs"),
  "90009": () => import("../.generated/client-question-chunks/academic-90009.mjs"),
};

const academicChunkPromises = new Map();
let supplementalPromise;
let lawPromise;
let skillPromise;
let scenarioPromise;
let predictionPromise;

function loadAcademicChunk(chunkId) {
  const loader = academicChunkLoaders[chunkId];
  if (!loader) throw new Error(`未知學科題庫分片: ${chunkId}`);
  if (!academicChunkPromises.has(chunkId)) {
    academicChunkPromises.set(chunkId, loader().then((module) => module.default));
  }
  return academicChunkPromises.get(chunkId);
}

function loadAcademicSupplementalQuestions() {
  supplementalPromise ??= import("../.generated/client-question-chunks/academic-supplemental.mjs")
    .then((module) => module.default);
  return supplementalPromise;
}

export function loadCurrentLawQuestions() {
  lawPromise ??= import("../.generated/client-question-chunks/law-current.mjs")
    .then((module) => module.default);
  return lawPromise;
}

export function loadSkillPracticeQuestions() {
  skillPromise ??= import("../.generated/client-question-chunks/skill.mjs")
    .then((module) => module.default);
  return skillPromise;
}

export function loadSkillScenarioQuestions() {
  scenarioPromise ??= import("../.generated/client-question-chunks/skill-scenarios.mjs")
    .then((module) => module.default);
  return scenarioPromise;
}

export function loadPredictionQuestions() {
  predictionPromise ??= import("../.generated/client-question-chunks/prediction-2026.mjs")
    .then((module) => module.default);
  return predictionPromise;
}

export async function loadOfficialAcademicQuestions(chunkIds = academicChunkIds) {
  const chunks = await Promise.all(chunkIds.map(loadAcademicChunk));
  return chunks.flat();
}

export async function loadAcademicPracticeQuestions() {
  const [supplemental, law, official] = await Promise.all([
    loadAcademicSupplementalQuestions(),
    loadCurrentLawQuestions(),
    loadOfficialAcademicQuestions(),
  ]);
  return [...supplemental, ...law, ...official];
}

export async function loadWrongReviewQuestionBank(wrongIds) {
  const ids = new Set(Array.isArray(wrongIds) ? wrongIds : []);
  const chunkIds = new Set();
  let includeSupplemental = false;
  let includeLaw = false;

  for (const id of ids) {
    if (id.startsWith("OFF-22200-")) {
      chunkIds.add("22200-wi01");
      chunkIds.add("22200-wi02");
      chunkIds.add("22200-wi03");
    } else {
      const subjectCode = /^OFF-(9000[6-9])-/.exec(id)?.[1];
      if (subjectCode) chunkIds.add(subjectCode);
      else if (id.startsWith("LAW-")) includeLaw = true;
      else if (id.startsWith("A-")) includeSupplemental = true;
    }
  }

  const loaders = [...chunkIds].map(loadAcademicChunk);
  if (includeSupplemental) loaders.unshift(loadAcademicSupplementalQuestions());
  if (includeLaw) loaders.unshift(loadCurrentLawQuestions());
  const chunks = await Promise.all(loaders);
  return chunks.flat().filter((question) => ids.has(question.id));
}
