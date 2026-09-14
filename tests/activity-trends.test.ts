import assert from "node:assert/strict";
import test from "node:test";
import { activityBuckets, entriesInActivityBuckets, periodComparison } from "../src/category-trends";
import { createEntry } from "../src/journal-storage";

const createdAt = new Date(2026, 8, 14, 12).toISOString();
const now = new Date(2026, 8, 14, 12);
const entry = (id: string, year: number, month: number, day: number, categoryIds = ["workout"]) => createEntry({ body: id, eventAt: new Date(year, month, day, 12).toISOString(), categoryIds }, { id, createdAt });

test("compares calendar-aligned weeks and months", () => {
  const entries = [entry("today", 2026, 8, 14), entry("last-week", 2026, 8, 10), entry("last-month", 2026, 7, 20)];
  assert.deepEqual(periodComparison(entries, "workout", "week", now), { currentCount: 1, previousCount: 1, change: 0, currentLabel: periodComparison(entries, "workout", "week", now).currentLabel });
  const month = periodComparison(entries, "workout", "month", now);
  assert.equal(month.currentCount, 2);
  assert.equal(month.previousCount, 1);
  assert.equal(month.change, 1);
});

test("builds eight weekly or six monthly buckets and supports category drill-down", () => {
  const entries = [entry("workout", 2026, 8, 14), entry("social", 2026, 8, 14, ["social"]), entry("older-workout", 2026, 7, 20)];
  const weeks = activityBuckets(entries, null, "week", now);
  const months = activityBuckets(entries, "workout", "month", now);
  assert.equal(weeks.length, 8);
  assert.equal(weeks.at(-1)?.count, 2);
  assert.equal(months.length, 6);
  assert.equal(months.reduce((sum, bucket) => sum + bucket.count, 0), 2);
  assert.deepEqual(entriesInActivityBuckets(entries, "workout", "month", now).map((item) => item.id), ["workout", "older-workout"]);
});
