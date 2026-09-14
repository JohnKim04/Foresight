import assert from "node:assert/strict";
import test from "node:test";
import { withDemoCheckIns } from "../src/demo-seed";
import { delayedCheckInQueue, recentCompletedCheckIns } from "../src/check-in-queue";
import { JournalSnapshot, JOURNAL_VERSION } from "../src/journal-storage";
import { categoryOutcomeInsights, phaseComparisonInsight } from "../src/outcome-insights";

const now = new Date("2026-09-14T18:00:00.000Z");
const empty: JournalSnapshot = { version: JOURNAL_VERSION, entries: [], categories: [], outcomeCheckIns: [], recoveryNeeded: false, ignoredEntries: 0 };

test("seeds a large insight history plus queue states idempotently", () => {
  const seeded = withDemoCheckIns(empty, now);
  const queue = delayedCheckInQueue(seeded, now);
  assert.equal(seeded.entries.length, 84);
  assert.equal(seeded.outcomeCheckIns.length, 163);
  assert.deepEqual(queue.map((item) => item.due), [true, true, false]);
  assert.equal(recentCompletedCheckIns(seeded, 8).length, 8);
  const insights = categoryOutcomeInsights(seeded.entries, seeded.outcomeCheckIns, seeded.categories, "delayed", 90, now);
  assert.equal(insights.length, 6);
  assert.equal(insights.find((insight) => insight.category.id === "suggested-workout")?.evidenceDepth, "Established");
  assert.equal(insights.find((insight) => insight.category.id === "suggested-alcohol")?.direction, "negative");
  const alcohol = seeded.categories.find((category) => category.id === "suggested-alcohol")!;
  assert.match(phaseComparisonInsight(seeded.entries, seeded.outcomeCheckIns, alcohol, 90, now)!.headline, /better right after to .*worse later/);
  const seededAgain = withDemoCheckIns(seeded, now);
  assert.equal(seededAgain.entries.length, 84);
  assert.equal(seededAgain.outcomeCheckIns.length, 163);
});
