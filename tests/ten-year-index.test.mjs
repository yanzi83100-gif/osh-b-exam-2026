import test from "node:test";
import assert from "node:assert/strict";
import { historyIndex, summarizeHistoryCoverage, validateHistoryEntry } from "../lib/history/index.mjs";

test("2017 through 2026 each has an honest evidence status", () => {
  assert.deepEqual(historyIndex.map((entry) => entry.year), [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  for (const entry of historyIndex) assert.deepEqual(validateHistoryEntry(entry), [], String(entry.year));
});

test("the index never relabels a reference bank as an official past paper", () => {
  for (const entry of historyIndex) {
    if (entry.sourceType === "official-reference-bank") assert.notEqual(entry.availability, "verified-past-paper");
    if (entry.availability === "unavailable") assert.equal(entry.questionCount, 0);
  }
  assert.deepEqual(summarizeHistoryCoverage(historyIndex), { years: 10, verifiedPastPaperYears: 0, unavailableYears: 9, referenceBankYears: 1 });
});

