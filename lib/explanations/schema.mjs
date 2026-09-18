/**
 * Produces the stable shape consumed by explanation loaders and renderers.
 * Invalid authoring data is retained where useful for validation, while absent
 * collections are made safe for callers to iterate.
 *
 * @param {unknown} record
 * @returns {FullExplanationRecord}
 */
export function normalizeExplanationRecord(record) {
  const value = record && typeof record === "object" ? record : {};
  const optionReasons = value.optionReasons && typeof value.optionReasons === "object" && !Array.isArray(value.optionReasons)
    ? { ...value.optionReasons }
    : {};
  const sourceRefs = Array.isArray(value.sourceRefs)
    ? value.sourceRefs.map((source) => (source && typeof source === "object" ? { ...source } : source))
    : [];

  const normalized = {
    questionId: typeof value.questionId === "string" ? value.questionId : "",
    correctReason: typeof value.correctReason === "string" ? value.correctReason : "",
    optionReasons,
    keyPoint: typeof value.keyPoint === "string" ? value.keyPoint : "",
    examTip: typeof value.examTip === "string" ? value.examTip : "",
    sourceRefs,
  };

  if (typeof value.conflictNote === "string") normalized.conflictNote = value.conflictNote;
  if (typeof value.conflictAdjudication === "string") normalized.conflictAdjudication = value.conflictAdjudication;
  if (typeof value.gradingStatus === "string") normalized.gradingStatus = value.gradingStatus;
  if (value.historicalGrading && typeof value.historicalGrading === "object" && !Array.isArray(value.historicalGrading)) {
    normalized.historicalGrading = {
      basisDate: value.historicalGrading.basisDate,
      basisSourceRef: cloneSourceRef(value.historicalGrading.basisSourceRef),
      currentLawDate: value.historicalGrading.currentLawDate,
      currentLawSourceRef: cloneSourceRef(value.historicalGrading.currentLawSourceRef),
    };
  }

  return normalized;
}

/**
 * @param {{ id: string, sourceStatus?: string, options?: Array<{ id: string }> }} question
 * @param {unknown} record
 * @param {Record<string, object>} [sourceRegistry]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFullExplanation(question, record, sourceRegistry) {
  const normalized = normalizeExplanationRecord(record);
  const questionId = question?.id ?? "";
  const errors = [];

  if (normalized.questionId !== questionId) errors.push(`${questionId} 題號不一致`);
  if (!hasText(normalized.correctReason)) errors.push(`${questionId} 缺少正解理由`);
  for (const option of question?.options ?? []) {
    if (!hasText(normalized.optionReasons[option.id])) errors.push(`${questionId} 缺少選項 ${option.id} 的理由`);
  }
  if (!hasText(normalized.keyPoint)) errors.push(`${questionId} 缺少核心考點`);
  if (!hasText(normalized.examTip)) errors.push(`${questionId} 缺少應考提示`);
  if (!normalized.sourceRefs.length) errors.push(`${questionId} 缺少來源`);
  let hasSubstantivePrimarySource = false;
  for (const source of normalized.sourceRefs) {
    if (!hasText(source?.sourceId) || !hasText(source?.locator)) {
      errors.push(`${questionId} 來源缺少 sourceId 或 locator`);
      continue;
    }

    const canonical = resolveCanonicalAcademicSource(sourceRegistry, source.sourceId);
    if (!canonical) {
      errors.push(`${questionId} 未登錄來源 sourceId ${source.sourceId}`);
      continue;
    }
    const locatorIsSubstantive = isPinpointLocator(source.locator);
    if (!locatorIsSubstantive) {
      errors.push(`${questionId} sourceRefs 必須提供非占位的精確 locator`);
    }
    if (
      locatorIsSubstantive &&
      canonical.source.grade === "A" &&
      canonical.source.primaryOfficial === true
    ) {
      hasSubstantivePrimarySource = true;
    }
  }
  if (normalized.sourceRefs.length && !hasSubstantivePrimarySource) {
    errors.push(`${questionId} 至少需要一筆非題庫的 grade-A primary official 實質來源`);
  }

  if (normalized.conflictAdjudication && !CONFLICT_ADJUDICATIONS.has(normalized.conflictAdjudication)) {
    errors.push(`${questionId} conflictAdjudication 無效: ${normalized.conflictAdjudication}`);
  }
  if (normalized.gradingStatus && !GRADING_STATUSES.has(normalized.gradingStatus)) {
    errors.push(`${questionId} gradingStatus 無效: ${normalized.gradingStatus}`);
  }
  if (
    normalized.gradingStatus === "excluded-source-deleted" &&
    question?.sourceStatus !== "deleted"
  ) {
    errors.push(`${questionId} excluded-source-deleted 僅適用於 sourceStatus 為 deleted 的題目`);
  }
  if (question?.sourceStatus === "deleted" && normalized.gradingStatus === "gradable") {
    errors.push(`${questionId} deleted 題目不得標記為 gradable`);
  }
  if (normalized.conflictAdjudication === "reviewed-conflict") {
    if (!hasText(normalized.conflictNote) || !ISO_DATE_PATTERN.test(normalized.conflictNote)) {
      errors.push(`${questionId} reviewed-conflict 必須提供含 YYYY-MM-DD 日期的 conflictNote`);
    }
    if (normalized.gradingStatus !== "gradable" && !normalized.gradingStatus?.startsWith("excluded-")) {
      errors.push(`${questionId} reviewed-conflict 必須指定 gradable 或 excluded-* gradingStatus`);
    }
    if (normalized.gradingStatus === "gradable") {
      validateHistoricalGrading(questionId, normalized, sourceRegistry, errors);
    }
  }
  if (
    normalized.conflictAdjudication === "reviewed-no-conflict" &&
    !["gradable", "excluded-source-deleted"].includes(normalized.gradingStatus)
  ) {
    errors.push(`${questionId} reviewed-no-conflict 必須指定 gradable 或 excluded-source-deleted gradingStatus`);
  }
  if (
    normalized.historicalGrading &&
    !(normalized.conflictAdjudication === "reviewed-conflict" && normalized.gradingStatus === "gradable")
  ) {
    errors.push(`${questionId} historicalGrading 僅適用於 reviewed-conflict 且 gradable`);
  }

  return { valid: errors.length === 0, errors };
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function cloneSourceRef(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...value } : value;
}

function validateHistoricalGrading(questionId, normalized, sourceRegistry, errors) {
  const historical = normalized.historicalGrading;
  if (!historical || typeof historical !== "object") {
    errors.push(`${questionId} reviewed-conflict 且 gradable 必須提供 historicalGrading`);
    return;
  }

  const validDates = {};
  for (const dateField of ["basisDate", "currentLawDate"]) {
    const date = historical[dateField];
    if (typeof date !== "string" || !ISO_DATE_EXACT_PATTERN.test(date)) {
      errors.push(`${questionId} historicalGrading.${dateField} 必須為 YYYY-MM-DD`);
      validDates[dateField] = false;
    } else if (!isValidIsoDate(date)) {
      errors.push(`${questionId} historicalGrading.${dateField} 必須為有效的 YYYY-MM-DD 日期`);
      validDates[dateField] = false;
    } else {
      validDates[dateField] = true;
    }
  }
  if (
    validDates.basisDate &&
    validDates.currentLawDate &&
    historical.currentLawDate <= historical.basisDate
  ) {
    errors.push(`${questionId} historicalGrading.currentLawDate 必須晚於 basisDate`);
  }

  const refs = [historical.basisSourceRef, historical.currentLawSourceRef];
  if (refs.every((ref) => ref && typeof ref === "object") && sourceIdsHaveSameCanonicalIdentity(refs[0], refs[1])) {
    errors.push(`${questionId} historicalGrading 歷史與現行來源必須使用不同的 canonical sourceId`);
  }

  for (const refField of ["basisSourceRef", "currentLawSourceRef"]) {
    const ref = historical[refField];
    const matchesAuthoredRef = hasText(ref?.sourceId) && hasText(ref?.locator) && normalized.sourceRefs.some(
      (source) => sourceRefsHaveSameIdentity(source, ref),
    );
    if (!matchesAuthoredRef) {
      errors.push(`${questionId} historicalGrading.${refField} 必須精確對應 sourceRefs`);
    }
    if (matchesAuthoredRef && hasText(ref?.locator) && !isPinpointLocator(ref.locator)) {
      errors.push(`${questionId} historicalGrading.${refField} 必須提供非占位的精確 locator`);
    }

    const source = resolveCanonicalAcademicSource(sourceRegistry, ref?.sourceId)?.source;
    if (!source || source.grade !== "A" || source.primaryOfficial !== true) {
      errors.push(`${questionId} historicalGrading.${refField} 必須解析為 grade-A primary official 來源`);
      continue;
    }
    const dateField = refField === "basisSourceRef" ? "basisDate" : "currentLawDate";
    if (validDates[dateField] && !source.evidenceDates?.includes(historical[dateField])) {
      errors.push(`${questionId} historicalGrading.${refField} 的 canonical evidenceDates 必須包含 ${historical[dateField]}`);
    }
  }
}

function sourceRefsHaveSameIdentity(left, right) {
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  if (!hasText(left.sourceId) || !hasText(left.locator) || !hasText(right.sourceId) || !hasText(right.locator)) {
    return false;
  }
  return normalizeSourceId(left.sourceId) === normalizeSourceId(right.sourceId)
    && normalizeLocatorIdentity(left.locator) === normalizeLocatorIdentity(right.locator);
}

function sourceIdsHaveSameCanonicalIdentity(left, right) {
  return hasText(left?.sourceId)
    && hasText(right?.sourceId)
    && normalizeSourceId(left.sourceId) === normalizeSourceId(right.sourceId);
}

function normalizeSourceId(value) {
  return value.normalize("NFKC").trim().toLocaleLowerCase("en-US");
}

const canonicalRegistryCache = new WeakMap();

/**
 * Resolves authored source IDs only after their security-relevant canonical
 * identity is normalized. The registry key remains the sole authority for the
 * public source identity and metadata.
 *
 * @param {Record<string, object>} sourceRegistry
 * @param {unknown} authoredSourceId
 * @returns {{ sourceId: string, source: object } | null}
 */
export function resolveCanonicalAcademicSource(sourceRegistry, authoredSourceId) {
  if (!sourceRegistry || typeof sourceRegistry !== "object" || !hasText(authoredSourceId)) return null;
  let canonicalRegistry = canonicalRegistryCache.get(sourceRegistry);
  if (!canonicalRegistry) {
    canonicalRegistry = new Map();
    for (const [sourceId, source] of Object.entries(sourceRegistry)) {
      const canonicalId = normalizeSourceId(sourceId);
      if (canonicalRegistry.has(canonicalId)) {
        throw new Error(`canonical sourceId 正規化後重複: ${sourceId}`);
      }
      canonicalRegistry.set(canonicalId, { sourceId, source });
    }
    canonicalRegistryCache.set(sourceRegistry, canonicalRegistry);
  }
  return canonicalRegistry.get(normalizeSourceId(authoredSourceId)) ?? null;
}

function isPinpointLocator(value) {
  const locator = value.normalize("NFKC").trim();
  return locator.length >= 2
    && !containsPlaceholderLocator(locator)
    && (
      PINPOINT_LOCATOR_PATTERN.test(locator) ||
      NAMED_SECTION_LOCATOR_PATTERN.test(locator) ||
      (locator.length >= 8 && LOCATOR_DETAIL_PATTERN.test(locator))
    );
}

function normalizeLocatorIdentity(value) {
  const normalized = value
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/\s+/gu, "");
  return normalizeChineseOrdinalDecoration(normalized)
    .replace(/[,.，。．;；:：]+$/gu, "");
}

function containsPlaceholderLocator(value) {
  const locator = normalizeLocatorSecurityInput(value);
  if (/[○〇]/u.test(locator)) return true;
  if (/(?:^|[^a-z])x(?:$|[^a-z])|^x(?=(?:article|section|table|page|pdf))/u.test(locator)) return true;
  if (
    /(?:^\s*\?|第(?:[^條項款目頁段章節期卷題]*\?[^條項款目頁段章節期卷題]*(?:條|項|款|目|頁|段|章|節|期|卷|題)|[^條項款目頁段章節期卷題]*(?:條|項|款|目|頁|段|章|節|期|卷|題)[^\p{L}]*\?)|(?:article|section|table|page)\s*(?:\?|[\w.-]+\s*\?\s*|[\w.-]+\s*\(\?\))|pdf\s+p(?:age)?\s*[.:-]?\s*(?:\?|\d+\s*\?|\d+\s*\(\?\))|§\s*(?:\?|[\w.-]+\s*\?|[\w.-]+\s*\(\?\)))/iu.test(locator)
  ) return true;
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(locator));
}

function normalizeLocatorSecurityInput(value) {
  return value
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/[\p{Default_Ignorable_Code_Point}\p{M}]/gu, "")
    .replace(/[\\/⁄∕⧵⧸]/gu, "/")
    .toLocaleLowerCase("en-US");
}

function normalizeChineseOrdinalDecoration(value) {
  return value.replace(
    /第[\p{Ps}\p{Pi}]*(\d+|[一二三四五六七八九十百千]+)[\p{Pe}\p{Pf}]*(條|項|款|目|頁|段|章|節|期|卷)/gu,
    "第$1$2",
  );
}

function isValidIsoDate(value) {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

const CONFLICT_ADJUDICATIONS = new Set(["reviewed-no-conflict", "reviewed-conflict"]);
const GRADING_STATUSES = new Set([
  "gradable",
  "excluded-future-law",
  "excluded-law-conflict",
  "excluded-no-valid-option",
  "excluded-source-deleted",
]);
const ISO_DATE_PATTERN = /\b20\d{2}-\d{2}-\d{2}\b/;
const ISO_DATE_EXACT_PATTERN = /^20\d{2}-\d{2}-\d{2}$/;
const PINPOINT_LOCATOR_PATTERN = /(?:第.+(?:條|項|款|目|頁|段|章|節|期|卷|題)|附表|附錄|公告事項|(?:article|section|table|page|§)\s*[\w.-]+|pdf\s+p(?:age)?\s*[.:-]?\s*\d+)/iu;
const NAMED_SECTION_LOCATOR_PATTERN = /(?:^[壹貳參肆伍陸柒捌玖拾]+、|(?:[a-z][a-z-]*\s+){2,}[a-z]|chapter|appendix|glossary|overview|introduction|summary|definitions?|symptoms?|health effects?|first aid|steps?|section|章|節|段|點|款|目|附註|摘要|前言|序言|定義|公式|圖表|表格|沿革|公告|案例|說明|規格|步驟|頁面|末段|基本概念)/iu;
const LOCATOR_DETAIL_PATTERN = /[\d「」『』()（）:：;；,，、／/—–-]/u;
const PLACEHOLDER_DECORATION = "[\\p{P}\\p{Z}\\s_]*";
const PLACEHOLDER_PUNCTUATION_DECORATION = "[\\p{P}_]*";
const PLACEHOLDER_REQUIRED_DECORATION = "[\\p{P}\\p{Z}\\s_]+";
const PLACEHOLDER_PATTERNS = [
  new RegExp(`(?:^|[^a-z])t${PLACEHOLDER_DECORATION}b${PLACEHOLDER_DECORATION}d(?:$|[^a-z])`, "u"),
  new RegExp(`(?:^|[^a-z])t${PLACEHOLDER_DECORATION}b${PLACEHOLDER_DECORATION}a(?:$|[^a-z])`, "u"),
  new RegExp(`(?:^|[^a-z])t${PLACEHOLDER_PUNCTUATION_DECORATION}o${PLACEHOLDER_PUNCTUATION_DECORATION}d${PLACEHOLDER_PUNCTUATION_DECORATION}o(?:$|[^a-z])`, "u"),
  new RegExp(`(?:^|[^a-z])(?:t${PLACEHOLDER_REQUIRED_DECORATION}o${PLACEHOLDER_DECORATION}d${PLACEHOLDER_DECORATION}o|t${PLACEHOLDER_DECORATION}o${PLACEHOLDER_DECORATION}d${PLACEHOLDER_REQUIRED_DECORATION}o)(?:$|[^a-z])`, "u"),
  new RegExp(`(?:^|[^a-z])u${PLACEHOLDER_DECORATION}n${PLACEHOLDER_DECORATION}k${PLACEHOLDER_DECORATION}n${PLACEHOLDER_DECORATION}o${PLACEHOLDER_DECORATION}w${PLACEHOLDER_DECORATION}n(?:$|[^a-z])`, "u"),
  new RegExp(`(?:^|[^a-z])n${PLACEHOLDER_DECORATION}a(?:$|[^a-z])`, "u"),
  /待[\p{P}\p{Z}\s_]*補/u,
  /待[\p{P}\p{Z}\s_]*填/u,
  /待[\p{P}\p{Z}\s_]*確[\p{P}\p{Z}\s_]*認/u,
  /未[\p{P}\p{Z}\s_]*確[\p{P}\p{Z}\s_]*認/u,
];

/**
 * @typedef {object} FullExplanationRecord
 * @property {string} questionId
 * @property {string} correctReason
 * @property {Record<string, string>} optionReasons
 * @property {string} keyPoint
 * @property {string} examTip
 * @property {string} [conflictNote]
 * @property {"reviewed-no-conflict"|"reviewed-conflict"} [conflictAdjudication]
 * @property {"gradable"|"excluded-future-law"|"excluded-law-conflict"|"excluded-no-valid-option"|"excluded-source-deleted"} [gradingStatus]
 * @property {{basisDate: string, basisSourceRef: {sourceId: string, locator: string}, currentLawDate: string, currentLawSourceRef: {sourceId: string, locator: string}}} [historicalGrading]
 * @property {Array<object>} sourceRefs
 */
