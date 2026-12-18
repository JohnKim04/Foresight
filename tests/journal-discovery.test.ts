import assert from "node:assert/strict";
import test from "node:test";
import { calendarDays, entriesForDay, entryCheckInLabel, filterEntriesByDateRange, filterJournalEntries, groupEntriesByDay } from "../src/journal-discovery";
import { JournalCategory, JournalEntry, OutcomeCheckIn } from "../src/journal-storage";

const categories: JournalCategory[] = [
  { id: "workout", name: "Workout", archivedAt: null },
  { id: "social", name: "Social", archivedAt: null },
];
const entries: JournalEntry[] = [
  { id: "one", body: "Evening run felt calm", eventAt: "2026-09-10T18:00:00.000Z", createdAt: "2026-09-10T18:00:00.000Z", updatedAt: "2026-09-10T18:00:00.000Z", categoryIds: ["workout"] },
  { id: "two", body: "Dinner with friends", eventAt: "2026-09-09T18:00:00.000Z", createdAt: "2026-09-09T18:00:00.000Z", updatedAt: "2026-09-09T18:00:00.000Z", categoryIds: ["social"] },
];
const checkIns: OutcomeCheckIn[] = [
  { id: "outcome-one", entryId: "one", phase: "delayed", status: "pending", dueAt: "2026-09-11T09:00:00.000Z", answeredAt: null, overall: null, note: "", excludedFromAnalysis: false, createdAt: "2026-09-10T18:00:00.000Z", updatedAt: "2026-09-10T18:00:00.000Z" },
];

test("filters journal text and category names with combined category and check-in filters", () => {
  assert.deepEqual(filterJournalEntries(entries, categories, checkIns, { query: "run calm", categoryId: "workout", checkIn: "scheduled" }).map((entry) => entry.id), ["one"]);
  assert.deepEqual(filterJournalEntries(entries, categories, checkIns, { query: "social", categoryId: null, checkIn: "none" }).map((entry) => entry.id), ["two"]);
});

test("limits the journal to an inclusive local-calendar date range", () => {
  assert.deepEqual(
    filterEntriesByDateRange(entries, { start: new Date("2026-09-10T00:00:00"), end: new Date("2026-09-10T23:59:59") }).map((entry) => entry.id),
    ["one"],
  );
  assert.deepEqual(
    filterEntriesByDateRange(entries, { start: new Date("2026-09-11T00:00:00"), end: new Date("2026-09-09T00:00:00") }).map((entry) => entry.id),
    ["one", "two"],
  );
});

test("groups a timeline and builds a stable six-week calendar grid", () => {
  assert.deepEqual(groupEntriesByDay(entries).map((group) => group.entries.map((entry) => entry.id)), [["one"], ["two"]]);
  const days = calendarDays(new Date(2026, 8, 1), entries);
  assert.equal(days.length, 42);
  assert.equal(days.find((day) => day.day === "2026-09-10")?.count, 1);
  assert.equal(entriesForDay(entries, "2026-09-09").map((entry) => entry.id).join(), "two");
});

test("describes the most actionable entry check-in state", () => {
  assert.equal(entryCheckInLabel("one", checkIns, new Date("2026-09-11T10:00:00.000Z")), "Check-in due");
  assert.equal(entryCheckInLabel("one", checkIns, new Date("2026-09-10T20:00:00.000Z")), "Check-in scheduled");
  assert.equal(entryCheckInLabel("two", checkIns), null);
});
