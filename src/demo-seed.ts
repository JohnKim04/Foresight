import { defaultCategories, JournalEntry, JournalSnapshot, OutcomeCheckIn, sortEntries } from "./journal-storage";

const ids = {
  overdueNightOut: "demo-entry-overdue-night-out",
  overdueWorkout: "demo-entry-overdue-workout",
  upcomingScrolling: "demo-entry-upcoming-scrolling",
  answeredWork: "demo-entry-answered-work",
  skippedSocial: "demo-entry-skipped-social",
} as const;

function shifted(now: Date, hours: number): string {
  return new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString();
}

function entry(id: string, body: string, eventAt: string, categoryIds: string[]): JournalEntry {
  return { id, body, eventAt, createdAt: eventAt, updatedAt: eventAt, categoryIds };
}

function pending(id: string, entryId: string, createdAt: string, dueAt: string): OutcomeCheckIn {
  return { id, entryId, phase: "delayed", status: "pending", dueAt, answeredAt: null, overall: null, note: "", excludedFromAnalysis: false, createdAt, updatedAt: createdAt };
}

export function withDemoCheckIns(journal: JournalSnapshot, now = new Date()): JournalSnapshot {
  const entries: JournalEntry[] = [
    entry(ids.overdueNightOut, "Went out for drinks and stayed later than I planned.", shifted(now, -72), ["suggested-alcohol", "suggested-social"]),
    entry(ids.overdueWorkout, "Did a short workout even though I felt low-energy beforehand.", shifted(now, -30), ["suggested-workout"]),
    entry(ids.upcomingScrolling, "Spent longer than I meant to scrolling after lunch.", shifted(now, -4), ["suggested-scrolling"]),
    entry(ids.answeredWork, "Pushed through a late work session to finish a project.", shifted(now, -192), ["suggested-work"]),
    entry(ids.skippedSocial, "Had a quiet dinner with friends after a busy week.", shifted(now, -96), ["suggested-social"]),
  ];
  const checkIns: OutcomeCheckIn[] = [
    pending("demo-outcome-overdue-night-out", ids.overdueNightOut, shifted(now, -72), shifted(now, -48)),
    pending("demo-outcome-overdue-workout", ids.overdueWorkout, shifted(now, -30), shifted(now, -18)),
    pending("demo-outcome-upcoming-scrolling", ids.upcomingScrolling, shifted(now, -4), shifted(now, 2)),
    { id: "demo-outcome-answered-work", entryId: ids.answeredWork, phase: "delayed", status: "answered", dueAt: shifted(now, -168), answeredAt: shifted(now, -156), overall: -1, note: "I finished it, but sleep and focus were worse the next morning.", excludedFromAnalysis: false, createdAt: shifted(now, -192), updatedAt: shifted(now, -156) },
    { id: "demo-outcome-skipped-social", entryId: ids.skippedSocial, phase: "delayed", status: "skipped", dueAt: shifted(now, -72), answeredAt: null, overall: null, note: "", excludedFromAnalysis: false, createdAt: shifted(now, -96), updatedAt: shifted(now, -70) },
  ];
  const entryIds = new Set(journal.entries.map((item) => item.id));
  const checkInIds = new Set(journal.outcomeCheckIns.map((item) => item.id));
  const categoryIds = new Set(journal.categories.map((item) => item.id));
  return {
    ...journal,
    categories: [...journal.categories, ...defaultCategories().filter((category) => !categoryIds.has(category.id))],
    entries: sortEntries([...journal.entries, ...entries.filter((item) => !entryIds.has(item.id))]),
    outcomeCheckIns: [...journal.outcomeCheckIns, ...checkIns.filter((item) => !checkInIds.has(item.id))],
  };
}
