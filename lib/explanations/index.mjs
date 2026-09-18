import {
  resolveCanonicalAcademicSource,
  validateFullExplanation,
} from "./schema.mjs";

/**
 * Applies independently-authored academic explanation records to transformed
 * official questions. Invalid records cannot be presented as full analyses.
 *
 * @param {Array<object>} questions
 * @param {Array<object>} records
 * @param {Record<string, object>} sourceRegistry
 * @returns {Array<object>}
 */
export function applyAcademicExplanations(questions, records, sourceRegistry) {
  const authored = new Map();

  for (const record of records) {
    if (authored.has(record?.questionId)) {
      throw new Error(`重複解析題號 ${record.questionId}`);
    }
    authored.set(record?.questionId, record);
  }

  return questions.map((question) => {
    const record = authored.get(question.id);
    if (!record) return question;

    const validation = validateFullExplanation(question, record, sourceRegistry);
    if (!validation.valid) throw new Error(validation.errors.join("\n"));

    const sourceRefs = record.sourceRefs.map((ref) => {
      const canonical = resolveCanonicalAcademicSource(sourceRegistry, ref.sourceId);
      const source = canonical?.source;
      if (!canonical || !source || typeof source !== "object") {
        throw new Error(`${question.id} 未登錄來源 sourceId ${ref.sourceId}`);
      }
      const missingMetadata = ["title", "url", "grade", "version", "checkedAt"]
        .filter((field) => !hasText(source[field]));
      if (missingMetadata.length) {
        throw new Error(
          `${question.id} 來源 ${ref.sourceId} 缺少 canonical metadata: ${missingMetadata.join(", ")}`,
        );
      }
      const canonicalFields = new Set([
        "title", "url", "grade", "version", "checkedAt", "primaryOfficial", "evidenceDates",
      ]);
      const authoredRef = Object.fromEntries(
        Object.entries(ref).filter(([field]) => !canonicalFields.has(field)),
      );
      return { ...authoredRef, sourceId: canonical.sourceId, ...source };
    });

    return {
      ...question,
      explanationStatus: "full-v2",
      explanation: record.conflictNote
        ? `${record.correctReason} ${record.conflictNote}`
        : record.correctReason,
      explanationParts: structuredClone(record),
      sourceRefs,
      lawReviewStatus: record.conflictAdjudication ?? question.lawReviewStatus,
      gradingStatus: record.gradingStatus ?? question.gradingStatus,
      gradable: record.gradingStatus
        ? record.gradingStatus === "gradable"
        : question.gradable !== false,
    };
  });
}

/**
 * Provides the stable top-level completion counters used by the dashboard.
 * Task 3 can extend this shape with subject and conflict breakdowns while
 * retaining these aggregate fields.
 *
 * @param {Array<{ explanationStatus?: string }>} questions
 * @returns {{ total: number, fullV2: number, officialAnswerOnly: number, incomplete: number }}
 */
export function academicExplanationSummary(questions) {
  let fullV2 = 0;
  let officialAnswerOnly = 0;

  for (const question of questions) {
    if (question?.explanationStatus === "full-v2") fullV2 += 1;
    if (question?.explanationStatus === "official-answer-only") officialAnswerOnly += 1;
  }

  return {
    total: questions.length,
    fullV2,
    officialAnswerOnly,
    incomplete: questions.length - fullV2,
  };
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}
