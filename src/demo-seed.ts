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

type HistoryScenario = {
  categoryId: string;
  count: number;
  immediate: (-2 | -1 | 0 | 1 | 2)[];
  delayed: (-2 | -1 | 0 | 1 | 2)[];
  bodies: string[];
};

const historyScenarios: HistoryScenario[] = [
  { categoryId: "suggested-workout", count: 20, immediate: [1, 1, 2, 0, 1], delayed: [1, 1, 2, 1, 0], bodies: ["Finished a workout even though motivation was low.", "Went for a run after sitting most of the day.", "Did a short strength session before dinner."] },
  { categoryId: "suggested-alcohol", count: 16, immediate: [1, 2, 1, 1, 0], delayed: [-2, -1, -2, -1, 0], bodies: ["Had drinks with friends and stayed out late.", "Went to a bar after dinner and had more than planned.", "Had a couple of drinks at a social event."] },
  { categoryId: "suggested-scrolling", count: 14, immediate: [0, 0, 1, 0, -1], delayed: [-1, -2, -1, 0, -1], bodies: ["Scrolled in bed longer than I intended.", "Opened social media for a break and lost track of time.", "Spent the evening switching between short videos."] },
  { categoryId: "suggested-social", count: 12, immediate: [1, 2, 1, 0, 1], delayed: [1, 1, 0, 1, -1], bodies: ["Met friends for a relaxed dinner.", "Went to a small gathering after work.", "Made time to catch up with someone I had missed."] },
  { categoryId: "suggested-work", count: 15, immediate: [0, 1, -1, 0, 1, -1], delayed: [1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1, -1], bodies: ["Worked later than planned to finish a task.", "Had a focused block of uninterrupted work.", "Took on extra work at the end of the day."] },
  { categoryId: "suggested-sleep", count: 7, immediate: [0, 0, 1, 0, 0], delayed: [1, 1, 0, 1, 1], bodies: ["Went to bed earlier and left my phone outside the room.", "Kept a consistent bedtime even though I was not tired yet.", "Gave myself a full night to sleep before a busy day."] },
];

export const DEMO_ENTRY_COUNT = 5 + historyScenarios.reduce((sum, scenario) => sum + scenario.count, 0);
export const DEMO_CHECK_IN_COUNT = 5 + historyScenarios.reduce((sum, scenario) => sum + scenario.count * 2, 0);
export type DemoDataState = "none" | "partial" | "complete";

export function demoDataState(journal: JournalSnapshot): DemoDataState {
  const entryCount = journal.entries.filter((item) => item.id.startsWith("demo-")).length;
  const checkInCount = journal.outcomeCheckIns.filter((item) => item.id.startsWith("demo-")).length;
  if (entryCount === 0 && checkInCount === 0) return "none";
  return entryCount >= DEMO_ENTRY_COUNT && checkInCount >= DEMO_CHECK_IN_COUNT ? "complete" : "partial";
}

function answeredCheckIn(id: string, entryId: string, phase: "immediate" | "delayed", eventAt: string, value: -2 | -1 | 0 | 1 | 2, index: number, count: number): OutcomeCheckIn {
  const isUnsure = index === count - 1;
  const excludedFromAnalysis = index === count - 2;
  const dueAt = phase === "delayed" ? new Date(Date.parse(eventAt) + 12 * 60 * 60 * 1000).toISOString() : null;
  const answeredAt = new Date(Date.parse(eventAt) + (phase === "delayed" ? 20 : 1) * 60 * 60 * 1000).toISOString();
  return {
    id,
    entryId,
    phase,
    status: isUnsure ? "not_sure" : "answered",
    dueAt,
    answeredAt,
    overall: isUnsure ? null : value,
    note: isUnsure ? "There were too many other factors to tell." : "",
    excludedFromAnalysis,
    createdAt: eventAt,
    updatedAt: answeredAt,
  };
}

function largeHistory(now: Date): { entries: JournalEntry[]; checkIns: OutcomeCheckIn[] } {
  const entries: JournalEntry[] = [];
  const checkIns: OutcomeCheckIn[] = [];
  historyScenarios.forEach((scenario, scenarioIndex) => {
    for (let index = 0; index < scenario.count; index += 1) {
      const eventAt = shifted(now, -(3 + index * 4 + scenarioIndex) * 24);
      const suffix = `${scenario.categoryId.replace("suggested-", "")}-${index + 1}`;
      const entryId = `demo-history-entry-${suffix}`;
      entries.push(entry(entryId, scenario.bodies[index % scenario.bodies.length], eventAt, [scenario.categoryId]));
      checkIns.push(answeredCheckIn(`demo-history-immediate-${suffix}`, entryId, "immediate", eventAt, scenario.immediate[index % scenario.immediate.length], index, scenario.count));
      checkIns.push(answeredCheckIn(`demo-history-delayed-${suffix}`, entryId, "delayed", eventAt, scenario.delayed[index % scenario.delayed.length], index, scenario.count));
    }
  });
  return { entries, checkIns };
}

export function withDemoCheckIns(journal: JournalSnapshot, now = new Date()): JournalSnapshot {
  const queueEntries: JournalEntry[] = [
    entry(ids.overdueNightOut, "Went out for drinks and stayed later than I planned.", shifted(now, -72), ["suggested-alcohol", "suggested-social"]),
    entry(ids.overdueWorkout, "Did a short workout even though I felt low-energy beforehand.", shifted(now, -30), ["suggested-workout"]),
    entry(ids.upcomingScrolling, "Spent longer than I meant to scrolling after lunch.", shifted(now, -4), ["suggested-scrolling"]),
    entry(ids.answeredWork, "Pushed through a late work session to finish a project.", shifted(now, -192), ["suggested-work"]),
    entry(ids.skippedSocial, "Had a quiet dinner with friends after a busy week.", shifted(now, -96), ["suggested-social"]),
  ];
  const queueCheckIns: OutcomeCheckIn[] = [
    pending("demo-outcome-overdue-night-out", ids.overdueNightOut, shifted(now, -72), shifted(now, -48)),
    pending("demo-outcome-overdue-workout", ids.overdueWorkout, shifted(now, -30), shifted(now, -18)),
    pending("demo-outcome-upcoming-scrolling", ids.upcomingScrolling, shifted(now, -4), shifted(now, 2)),
    { id: "demo-outcome-answered-work", entryId: ids.answeredWork, phase: "delayed", status: "answered", dueAt: shifted(now, -168), answeredAt: shifted(now, -156), overall: -1, note: "I finished it, but sleep and focus were worse the next morning.", excludedFromAnalysis: false, createdAt: shifted(now, -192), updatedAt: shifted(now, -156) },
    { id: "demo-outcome-skipped-social", entryId: ids.skippedSocial, phase: "delayed", status: "skipped", dueAt: shifted(now, -72), answeredAt: null, overall: null, note: "", excludedFromAnalysis: false, createdAt: shifted(now, -96), updatedAt: shifted(now, -70) },
  ];
  const history = largeHistory(now);
  const entries = [...queueEntries, ...history.entries];
  const checkIns = [...queueCheckIns, ...history.checkIns];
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

export function withoutDemoData(journal: JournalSnapshot): JournalSnapshot {
  const demoEntryIds = new Set(journal.entries.filter((item) => item.id.startsWith("demo-")).map((item) => item.id));
  return {
    ...journal,
    entries: journal.entries.filter((item) => !demoEntryIds.has(item.id)),
    outcomeCheckIns: journal.outcomeCheckIns.filter((item) => !item.id.startsWith("demo-") && !demoEntryIds.has(item.entryId)),
  };
}
