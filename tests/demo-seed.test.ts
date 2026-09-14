import assert from "node:assert/strict";
import test from "node:test";
import { demoDataState, withDemoCheckIns, withoutDemoData } from "../src/demo-seed";
import { delayedCheckInQueue, recentCompletedCheckIns } from "../src/check-in-queue";
import { JournalSnapshot, JOURNAL_VERSION } from "../src/journal-storage";
import { categoryOutcomeInsights, outcomeChangeInsight, phaseComparisonInsight } from "../src/outcome-insights";

const now = new Date("2026-09-14T18:00:00.000Z");
const empty: JournalSnapshot = { version: JOURNAL_VERSION, entries: [], categories: [], outcomeCheckIns: [], recoveryNeeded: false, ignoredEntries: 0 };

test("seeds a large insight history plus queue states idempotently", () => {
  const seeded = withDemoCheckIns(empty, now);
  const queue = delayedCheckInQueue(seeded, now);
  assert.equal(seeded.entries.length, 89);
  assert.equal(seeded.outcomeCheckIns.length, 173);
  assert.equal(demoDataState(seeded), "complete");
  assert.deepEqual(queue.map((item) => item.due), [true, true, false]);
  assert.equal(recentCompletedCheckIns(seeded, 8).length, 8);
  const insights = categoryOutcomeInsights(seeded.entries, seeded.outcomeCheckIns, seeded.categories, "delayed", 90, now);
  assert.equal(insights.length, 6);
  assert.equal(insights.find((insight) => insight.category.id === "suggested-workout")?.evidenceDepth, "Established");
  assert.equal(insights.find((insight) => insight.category.id === "suggested-alcohol")?.direction, "negative");
  const alcohol = seeded.categories.find((category) => category.id === "suggested-alcohol")!;
  assert.match(phaseComparisonInsight(seeded.entries, seeded.outcomeCheckIns, alcohol, 90, now)!.headline, /better right after to .*worse later/);
  const work = seeded.categories.find((category) => category.id === "suggested-work")!;
  assert.match(outcomeChangeInsight(seeded.entries, seeded.outcomeCheckIns, work, "delayed", 90, now)!.headline, /more positive/);
  const seededAgain = withDemoCheckIns(seeded, now);
  assert.equal(seededAgain.entries.length, 89);
  assert.equal(seededAgain.outcomeCheckIns.length, 173);
  const cleaned = withoutDemoData(seededAgain);
  assert.equal(cleaned.entries.length, 0);
  assert.equal(cleaned.outcomeCheckIns.length, 0);
  assert.equal(demoDataState(cleaned), "none");
  assert.equal(demoDataState({ ...seeded, entries: seeded.entries.slice(0, 5) }), "partial");
});

test("removes only development fixtures", () => {
  const userEntry = { id: "user-entry", body: "Keep me", eventAt: now.toISOString(), createdAt: now.toISOString(), updatedAt: now.toISOString(), categoryIds: [] };
  const seeded = withDemoCheckIns({ ...empty, entries: [userEntry] }, now);
  const cleaned = withoutDemoData(seeded);
  assert.deepEqual(cleaned.entries.map((entry) => entry.id), ["user-entry"]);
});
