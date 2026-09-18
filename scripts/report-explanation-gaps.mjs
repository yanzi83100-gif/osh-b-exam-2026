import {
  getAcademicExplanationCoverage,
  officialAcademicQuestions,
  officialAcademicSourceInventory,
} from "../lib/questions.mjs";

const filters = parseArguments(process.argv.slice(2));
const selected = officialAcademicQuestions.filter((question) => (
  (!filters.subject || question.subjectCode === filters.subject)
  && (!filters.chapter || question.sourceChapter === filters.chapter)
));
const report = getAcademicExplanationCoverage(selected);
const label = filters.chapter && filters.subject
  ? `${filters.subject}-${filters.chapter}`
  : filters.subject ?? "all subjects";

if (!filters.subject && !filters.chapter) {
  const source = officialAcademicSourceInventory;
  console.log(`Source inventory: ${source.total} raw, ${source.renderableTotal} renderable, ${source.nonRenderable} image-only excluded`);
}
console.log(`${label}: ${report.fullV2}/${report.total} full-v2, ${report.incomplete} incomplete`);
console.log(`Status: ${formatCounts(report.status)}`);
console.log(`Conflict screening: ${formatCounts(report.conflicts)}`);

const incomplete = selected.filter((question) => question.explanationStatus !== "full-v2");
if (incomplete.length) {
  console.log("\nIncomplete explanation IDs:");
  for (const [file, questions] of groupByExplanationFile(incomplete)) {
    console.log(`${file} (${questions.length})`);
    for (const question of questions) console.log(`  ${question.id}`);
  }
}

if (filters.requireComplete && incomplete.length) {
  console.error(`解析尚未完成：${incomplete.length} 題不是 full-v2。`);
  process.exitCode = 1;
}

function parseArguments(args) {
  const filters = { subject: null, chapter: null, requireComplete: false };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--require-complete") {
      filters.requireComplete = true;
      continue;
    }
    if (argument === "--subject" || argument === "--chapter") {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${argument} requires a value`);
      filters[argument.slice(2)] = value;
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }
  return filters;
}

function groupByExplanationFile(questions) {
  const groups = new Map();
  for (const question of questions) {
    const file = question.subjectCode === "22200"
      ? `data/explanations/22200-${question.sourceChapter}.json`
      : `data/explanations/${question.subjectCode}.json`;
    const group = groups.get(file) ?? [];
    group.push(question);
    groups.set(file, group);
  }
  return [...groups.entries()];
}

function formatCounts(counts) {
  return Object.entries(counts).map(([key, count]) => `${key}=${count}`).join(", ");
}
