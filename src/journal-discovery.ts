import { JournalCategory, JournalEntry, OutcomeCheckIn } from "./journal-storage";

export type JournalCheckInFilter = "all" | "none" | "scheduled" | "answered";
export type JournalView = "timeline" | "calendar";

export type JournalDiscoveryFilters = {
  query: string;
  categoryId: string | null;
  checkIn: JournalCheckInFilter;
};

export type JournalDateRange = {
  start: Date;
  end: Date;
};

export type TimelineGroup = { day: string; entries: JournalEntry[] };
export type CalendarDay = { day: string; date: Date; inMonth: boolean; count: number };

export function localDayKey(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function entryMatchesCheckIn(entryId: string, checkIns: OutcomeCheckIn[], filter: JournalCheckInFilter): boolean {
  if (filter === "all") return true;
  const related = checkIns.filter((checkIn) => checkIn.entryId === entryId);
  if (filter === "none") return related.length === 0;
  if (filter === "scheduled") return related.some((checkIn) => checkIn.phase === "delayed" && checkIn.status === "pending");
  return related.some((checkIn) => checkIn.status === "answered" || checkIn.status === "not_sure");
}

export function filterJournalEntries(
  entries: JournalEntry[],
  categories: JournalCategory[],
  checkIns: OutcomeCheckIn[],
  filters: JournalDiscoveryFilters,
): JournalEntry[] {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const tokens = filters.query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    if (filters.categoryId && !entry.categoryIds.includes(filters.categoryId)) return false;
    if (!entryMatchesCheckIn(entry.id, checkIns, filters.checkIn)) return false;
    if (tokens.length === 0) return true;
    const haystack = `${entry.body} ${entry.categoryIds.map((id) => names.get(id) ?? "").join(" ")}`.toLocaleLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

/** Keeps entries whose local calendar day falls within an inclusive range. */
export function filterEntriesByDateRange(entries: JournalEntry[], range: JournalDateRange | null): JournalEntry[] {
  if (!range) return entries;
  const start = localDayKey(range.start);
  const end = localDayKey(range.end);
  const [firstDay, lastDay] = start <= end ? [start, end] : [end, start];
  return entries.filter((entry) => {
    const day = localDayKey(entry.eventAt);
    return day >= firstDay && day <= lastDay;
  });
}

export function groupEntriesByDay(entries: JournalEntry[]): TimelineGroup[] {
  const groups = new Map<string, JournalEntry[]>();
  for (const entry of entries) {
    const key = localDayKey(entry.eventAt);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups].map(([day, groupedEntries]) => ({ day, entries: groupedEntries }));
}

export function calendarDays(month: Date, entries: JournalEntry[]): CalendarDay[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const key = localDayKey(entry.eventAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const day = localDayKey(date);
    return { day, date, inMonth: date.getMonth() === month.getMonth(), count: counts.get(day) ?? 0 };
  });
}

export function entriesForDay(entries: JournalEntry[], day: string): JournalEntry[] {
  return entries.filter((entry) => localDayKey(entry.eventAt) === day);
}

export function entryCheckInLabel(entryId: string, checkIns: OutcomeCheckIn[], now = new Date()): string | null {
  const related = checkIns.filter((checkIn) => checkIn.entryId === entryId);
  const pending = related.find((checkIn) => checkIn.phase === "delayed" && checkIn.status === "pending" && checkIn.dueAt);
  if (pending?.dueAt && Date.parse(pending.dueAt) <= now.getTime()) return "Check-in due";
  if (pending) return "Check-in scheduled";
  if (related.some((checkIn) => checkIn.status === "answered" || checkIn.status === "not_sure")) return "Reflected";
  return null;
}
