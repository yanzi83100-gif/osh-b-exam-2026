import historyData from "../../data/history/2017-2026-index.json" with { type: "json" };

const SOURCE_TYPES = new Set(["official-past-paper", "official-reference-bank", "candidate-recall", "unavailable"]);
const AVAILABILITY = new Set(["verified-past-paper", "current-reference-bank", "unavailable"]);

export const historyIndex = historyData.map((entry) => ({ ...entry }));

export function validateHistoryEntry(entry) {
  const errors = [];
  if (!Number.isInteger(entry?.year) || entry.year < 2017 || entry.year > 2026) errors.push("year");
  if (!SOURCE_TYPES.has(entry?.sourceType)) errors.push("sourceType");
  if (!AVAILABILITY.has(entry?.availability)) errors.push("availability");
  if (!Number.isInteger(entry?.questionCount) || entry.questionCount < 0) errors.push("questionCount");
  if (entry?.availability === "unavailable" && entry.questionCount !== 0) errors.push("unavailable-count");
  if (entry?.sourceType === "official-reference-bank" && entry.availability === "verified-past-paper") errors.push("reference-is-not-past-paper");
  if (typeof entry?.sourceUrl !== "string" || !entry.sourceUrl.startsWith("https://www.wdasec.gov.tw/")) errors.push("sourceUrl");
  if (!/^2026-\d{2}-\d{2}$/.test(entry?.checkedAt ?? "")) errors.push("checkedAt");
  if (typeof entry?.note !== "string" || entry.note.length < 20) errors.push("note");
  return errors;
}

export function summarizeHistoryCoverage(index) {
  return {
    years: index.length,
    verifiedPastPaperYears: index.filter((entry) => entry.availability === "verified-past-paper").length,
    unavailableYears: index.filter((entry) => entry.availability === "unavailable").length,
    referenceBankYears: index.filter((entry) => entry.sourceType === "official-reference-bank").length,
  };
}

