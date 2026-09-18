import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  currentLawQuestions,
  officialAcademicQuestions,
  skillPracticeQuestions,
  verifiedQuestions,
} from "../lib/questions.mjs";
import { predictionQuestions2026 } from "../lib/prediction/schema.mjs";
import { skillScenarioQuestions } from "../lib/skill/scenario-schema.mjs";

const outputDirectory = new URL("../.generated/client-question-chunks/", import.meta.url);

const academicGroups = {
  "22200-wi01": (question) => question.subjectCode === "22200" && question.sourceChapter === "wi01",
  "22200-wi02": (question) => question.subjectCode === "22200" && question.sourceChapter === "wi02",
  "22200-wi03": (question) => question.subjectCode === "22200" && question.sourceChapter === "wi03",
  "90006": (question) => question.subjectCode === "90006",
  "90007": (question) => question.subjectCode === "90007",
  "90008": (question) => question.subjectCode === "90008",
  "90009": (question) => question.subjectCode === "90009",
};

function serializeModule(value) {
  const serialized = JSON.stringify(value).replaceAll("<", "\\u003c");
  return `const questions=${serialized};\nexport default questions;\n`;
}

export async function generateClientQuestionChunks() {
  await mkdir(outputDirectory, { recursive: true });
  const writes = Object.entries(academicGroups).map(([chunkId, predicate]) => (
    writeFile(
      new URL(`academic-${chunkId}.mjs`, outputDirectory),
      serializeModule(officialAcademicQuestions.filter(predicate)),
      "utf8",
    )
  ));
  writes.push(
    writeFile(
      new URL("academic-supplemental.mjs", outputDirectory),
      serializeModule(verifiedQuestions.filter((question) => question.exam === "academic")),
      "utf8",
    ),
    writeFile(
      new URL("law-current.mjs", outputDirectory),
      serializeModule(currentLawQuestions),
      "utf8",
    ),
    writeFile(
      new URL("skill.mjs", outputDirectory),
      serializeModule(skillPracticeQuestions),
      "utf8",
    ),
    writeFile(
      new URL("skill-scenarios.mjs", outputDirectory),
      serializeModule(skillScenarioQuestions),
      "utf8",
    ),
    writeFile(
      new URL("prediction-2026.mjs", outputDirectory),
      serializeModule(predictionQuestions2026),
      "utf8",
    ),
  );
  await Promise.all(writes);
  return fileURLToPath(outputDirectory);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const directory = await generateClientQuestionChunks();
  console.log(`Generated lazy client question chunks: ${directory}`);
}
