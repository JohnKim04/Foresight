import assert from "node:assert/strict";
import test from "node:test";
import { withDemoCheckIns } from "../src/demo-seed";
import { delayedCheckInQueue, recentCompletedCheckIns } from "../src/check-in-queue";
import { JournalSnapshot, JOURNAL_VERSION } from "../src/journal-storage";

const now = new Date("2026-09-14T18:00:00.000Z");
const empty: JournalSnapshot = { version: JOURNAL_VERSION, entries: [], categories: [], outcomeCheckIns: [], recoveryNeeded: false, ignoredEntries: 0 };

test("seeds overdue, upcoming, and historical delayed check-ins idempotently", () => {
  const seeded = withDemoCheckIns(empty, now);
  const queue = delayedCheckInQueue(seeded, now);
  assert.equal(seeded.entries.length, 5);
  assert.deepEqual(queue.map((item) => item.due), [true, true, false]);
  assert.deepEqual(recentCompletedCheckIns(seeded).map((item) => item.checkIn.status), ["skipped", "answered"]);
  const seededAgain = withDemoCheckIns(seeded, now);
  assert.equal(seededAgain.entries.length, 5);
  assert.equal(seededAgain.outcomeCheckIns.length, 5);
});
