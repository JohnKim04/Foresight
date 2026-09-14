import assert from "node:assert/strict";
import test from "node:test";
import { categoryOutcomeInsight, categoryOutcomeInsights, closestInsightProgress, evidenceDepth, outcomeChangeInsight, outcomeDirection, phaseComparisonInsight } from "../src/outcome-insights";
import { createEntry, JournalCategory, OutcomeCheckIn, OutcomePhase, OutcomeValue } from "../src/journal-storage";

const now = new Date("2026-09-14T18:00:00.000Z");
const category = (id: string): JournalCategory => ({ id, name: id[0].toUpperCase() + id.slice(1), archivedAt: null });
const entry = (id: string, categoryId: string) => createEntry({ body: id, eventAt: "2026-09-10T10:00:00.000Z", categoryIds: [categoryId] }, { id, createdAt: "2026-09-10T10:00:00.000Z" });
const response = (id: string, entryId: string, phase: OutcomePhase, overall: OutcomeValue): OutcomeCheckIn => ({ id, entryId, phase, status: "answered", dueAt: phase === "delayed" ? "2026-09-11T10:00:00.000Z" : null, answeredAt: "2026-09-11T12:00:00.000Z", overall, note: "", excludedFromAnalysis: false, createdAt: "2026-09-10T10:00:00.000Z", updatedAt: "2026-09-11T12:00:00.000Z" });

test("writes a directional, non-causal insight only after five responses", () => {
  const workout = category("workout");
  const entries = Array.from({ length: 6 }, (_, index) => entry(`entry-${index}`, workout.id));
  const checkIns = entries.map((item, index) => response(`outcome-${index}`, item.id, "delayed", index === 5 ? 0 : 1));
  const insight = categoryOutcomeInsight(entries, checkIns, workout, "delayed", 30, now)!;
  assert.equal(insight.direction, "positive");
  assert.equal(insight.headline, "Workout was followed by feeling better in 5 of 6 later check-ins.");
  assert.equal(insight.evidenceDepth, "Early");
  assert.equal(categoryOutcomeInsight(entries, checkIns.slice(0, 4), workout, "delayed", 30, now), null);
});

test("classifies neutral and mixed distributions without overstating them", () => {
  assert.equal(outcomeDirection({ numericCount: 5, average: 0, betterCount: 0, sameCount: 4, worseCount: 1 } as never), "neutral");
  assert.equal(outcomeDirection({ numericCount: 6, average: 0, betterCount: 3, sameCount: 0, worseCount: 3 } as never), "mixed");
  assert.equal(evidenceDepth(8), "Building");
  assert.equal(evidenceDepth(15), "Established");
});

test("ranks stronger category outcomes and explains meaningful phase shifts", () => {
  const workout = category("workout");
  const alcohol = category("alcohol");
  const categories = [workout, alcohol];
  const entries = categories.flatMap((item) => Array.from({ length: 6 }, (_, index) => entry(`${item.id}-${index}`, item.id)));
  const delayed = entries.map((item, index) => response(`delayed-${index}`, item.id, "delayed", item.categoryIds[0] === "workout" ? 1 : -2));
  const immediateAlcohol = entries.filter((item) => item.categoryIds[0] === "alcohol").map((item, index) => response(`immediate-${index}`, item.id, "immediate", 1));
  const insights = categoryOutcomeInsights(entries, [...delayed, ...immediateAlcohol], categories, "delayed", 30, now);
  assert.equal(insights[0].category.id, "alcohol");
  assert.match(phaseComparisonInsight(entries, [...delayed, ...immediateAlcohol], alcohol, 30, now)!.headline, /shifted from a little better right after to much worse later/);
});

test("shows the nearest category when evidence is sparse", () => {
  const workout = category("workout");
  const entries = Array.from({ length: 3 }, (_, index) => entry(`entry-${index}`, workout.id));
  const checkIns = entries.slice(0, 2).map((item, index) => response(`outcome-${index}`, item.id, "delayed", 1));
  assert.deepEqual(closestInsightProgress(entries, checkIns, [workout], "delayed", 30, now), { category: workout, numericCount: 2, needed: 3 });
});

test("describes a recent outcome change only with enough evidence in both halves", () => {
  const work = category("work");
  const earlier = Array.from({ length: 3 }, (_, index) => createEntry({ body: `Earlier ${index}`, eventAt: `2026-07-${String(5 + index).padStart(2, "0")}T10:00:00.000Z`, categoryIds: [work.id] }, { id: `earlier-${index}`, createdAt: "2026-07-05T10:00:00.000Z" }));
  const recent = Array.from({ length: 3 }, (_, index) => createEntry({ body: `Recent ${index}`, eventAt: `2026-09-${String(5 + index).padStart(2, "0")}T10:00:00.000Z`, categoryIds: [work.id] }, { id: `recent-${index}`, createdAt: "2026-09-05T10:00:00.000Z" }));
  const checkIns = [...earlier.map((item, index) => response(`earlier-outcome-${index}`, item.id, "delayed", -1)), ...recent.map((item, index) => response(`recent-outcome-${index}`, item.id, "delayed", 1))];
  const change = outcomeChangeInsight([...recent, ...earlier], checkIns, work, "delayed", 90, now)!;
  assert.match(change.headline, /recent later responses were more positive/);
  assert.equal(change.earlierCount, 3);
  assert.equal(outcomeChangeInsight([...recent, ...earlier], checkIns.slice(0, 5), work, "delayed", 90, now), null);
});
