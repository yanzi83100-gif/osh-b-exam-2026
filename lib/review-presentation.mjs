/**
 * Converts merged question data into the stable presentation shape consumed by
 * both the React result page and the self-contained offline artifact.
 *
 * @param {object} question
 */
export function getExplanationViewModel(question) {
  const completion = getExplanationCompletion(question);
  const parts = question?.explanationParts ?? {};
  const resolvedSources = Array.isArray(question?.sourceRefs) && question.sourceRefs.length
    ? question.sourceRefs.map((source) => ({ ...source }))
    : question?.sourceTitle
      ? [{
          title: question.sourceTitle,
          url: question.sourceUrl,
          locator: question.versionNote ?? question.sourceVersion ?? "來源頁面",
          grade: question.sourceGrade,
        }]
      : [];
  const options = (question?.options ?? []).map((option) => ({
    id: option.id,
    text: option.text,
    reason: parts.optionReasons?.[option.id] ?? "本題尚無逐項判讀。",
  }));
  const historical = parts.historicalGrading;
  const conflict = parts.conflictNote
    ? {
        oldStandard: parts.correctReason || question?.explanation || "—",
        newLawChange: parts.conflictNote,
        basisDate: historical?.basisDate,
        currentLawDate: historical?.currentLawDate,
        basisSource: findResolvedSource(resolvedSources, historical?.basisSourceRef),
        currentLawSource: findResolvedSource(resolvedSources, historical?.currentLawSourceRef),
      }
    : null;

  return {
    status: completion.status,
    completion,
    correctReason: parts.correctReason || question?.explanation || "尚無解析。",
    options,
    sources: resolvedSources,
    keyPoint: parts.keyPoint || question?.explanation || "尚無核心考點。",
    examTip: parts.examTip || "請依官方答案與來源定位複核。",
    conflict,
  };
}

/**
 * A question is complete when its explanation has passed either the current
 * structured review or the legacy reviewed explanation workflow.
 *
 * @param {object} question
 */
export function isExplanationComplete(question) {
  return question?.explanationStatus === "full-v2" || question?.explanationStatus === "full";
}

/**
 * Produces the single completion label used by cards, counts, panels and
 * filters in both delivery formats.
 *
 * @param {object} question
 */
export function getExplanationCompletion(question) {
  const status = typeof question?.explanationStatus === "string"
    ? question.explanationStatus
    : "missing";
  if (isExplanationComplete(question)) {
    const detail = status === "full-v2" ? "逐項理由與來源定位完整" : "解析與來源已查核";
    return { status, complete: true, label: "完整解析", detail };
  }
  if (status === "official-answer-only") {
    return { status, complete: false, label: "官方答案／解析待補", detail: "官方答案／解析待補" };
  }
  return { status: "missing", complete: false, label: "解析待補", detail: "解析待補" };
}

/** @param {object[]} questions */
export function countCompleteExplanations(questions) {
  return questions.reduce((total, question) => total + (isExplanationComplete(question) ? 1 : 0), 0);
}

/**
 * Includes both adjudicated historical conflicts and questions reviewed for
 * the dedicated 2026 current-law mode.
 *
 * @param {object} question
 */
export function isLawReviewQuestion(question) {
  return question?.lawReviewStatus === "reviewed-conflict"
    || question?.lawReviewStatus === "reviewed-2026";
}

/**
 * Filters graded review records. Answers remain owned by the exam component;
 * callers pass only the correctness already derived from that state.
 *
 * @param {Array<{ correct: boolean, question: object }>} items
 * @param {"all"|"wrong"|"conflict"|"full"} filter
 */
export function filterReviewItems(items, filter) {
  if (filter === "wrong") return items.filter((item) => !item.correct);
  if (filter === "conflict") {
    return items.filter((item) => isLawReviewQuestion(item.question));
  }
  if (filter === "full") {
    return items.filter((item) => isExplanationComplete(item.question));
  }
  return items;
}

function findResolvedSource(sources, reference) {
  if (!reference) return undefined;
  return sources.find((source) => (
    normalizeSourceId(source.sourceId) === normalizeSourceId(reference.sourceId)
    && normalizeLocator(source.locator) === normalizeLocator(reference.locator)
  ));
}

function normalizeSourceId(value) {
  return String(value ?? "").normalize("NFKC").trim().toLowerCase();
}

function normalizeLocator(value) {
  return String(value ?? "").normalize("NFKC").replace(/\s+/gu, "").trim();
}
