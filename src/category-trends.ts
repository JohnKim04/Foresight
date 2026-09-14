import { JournalCategory, JournalEntry } from "./journal-storage";

export type TrendRange = 7 | 30 | 90;
export type CategoryTrend = { category: JournalCategory; currentCount: number; previousCount: number; change: number };
export type DailyActivity = { day: string; count: number };
export type TrendGranularity = "week" | "month";
export type PeriodComparison = { currentCount: number; previousCount: number; change: number; currentLabel: string };
export type ActivityBucket = { key: string; label: string; count: number };

function startOfLocalDay(value: Date): Date {
  const result = new Date(value);
  result.setHours(0, 0, 0, 0);
  return result;
}

function dayKey(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function startOfPeriod(value: Date, granularity: TrendGranularity): Date {
  const result = startOfLocalDay(value);
  if (granularity === "month") {
    result.setDate(1);
  } else {
    const mondayOffset = (result.getDay() + 6) % 7;
    result.setDate(result.getDate() - mondayOffset);
  }
  return result;
}

function shiftPeriod(value: Date, granularity: TrendGranularity, amount: number): Date {
  const result = new Date(value);
  if (granularity === "month") result.setMonth(result.getMonth() + amount);
  else result.setDate(result.getDate() + (amount * 7));
  return result;
}

function entriesInPeriod(entries: JournalEntry[], categoryId: string | null, start: Date, end: Date): JournalEntry[] {
  return entries.filter((entry) => {
    const eventAt = Date.parse(entry.eventAt);
    return (!categoryId || entry.categoryIds.includes(categoryId)) && eventAt >= start.getTime() && eventAt < end.getTime();
  });
}

export function periodComparison(entries: JournalEntry[], categoryId: string | null, granularity: TrendGranularity, now = new Date()): PeriodComparison {
  const currentStart = startOfPeriod(now, granularity);
  const nextStart = shiftPeriod(currentStart, granularity, 1);
  const previousStart = shiftPeriod(currentStart, granularity, -1);
  const currentCount = entriesInPeriod(entries, categoryId, currentStart, nextStart).length;
  const previousCount = entriesInPeriod(entries, categoryId, previousStart, currentStart).length;
  const currentLabel = new Intl.DateTimeFormat(undefined, granularity === "week" ? { month: "short", day: "numeric" } : { month: "long", year: "numeric" }).format(currentStart);
  return { currentCount, previousCount, change: currentCount - previousCount, currentLabel };
}

export function activityBuckets(entries: JournalEntry[], categoryId: string | null, granularity: TrendGranularity, now = new Date()): ActivityBucket[] {
  const bucketCount = granularity === "week" ? 8 : 6;
  const currentStart = startOfPeriod(now, granularity);
  const firstStart = shiftPeriod(currentStart, granularity, -(bucketCount - 1));
  return Array.from({ length: bucketCount }, (_, index) => {
    const start = shiftPeriod(firstStart, granularity, index);
    const end = shiftPeriod(start, granularity, 1);
    return {
      key: start.toISOString(),
      label: new Intl.DateTimeFormat(undefined, granularity === "week" ? { month: "short", day: "numeric" } : { month: "short" }).format(start),
      count: entriesInPeriod(entries, categoryId, start, end).length,
    };
  });
}

export function entriesInActivityBuckets(entries: JournalEntry[], categoryId: string | null, granularity: TrendGranularity, now = new Date()): JournalEntry[] {
  const buckets = activityBuckets(entries, categoryId, granularity, now);
  if (buckets.length === 0) return [];
  const start = Date.parse(buckets[0].key);
  const end = shiftPeriod(startOfPeriod(now, granularity), granularity, 1).getTime();
  return entries.filter((entry) => (!categoryId || entry.categoryIds.includes(categoryId)) && Date.parse(entry.eventAt) >= start && Date.parse(entry.eventAt) < end);
}

function countInWindow(entries: JournalEntry[], categoryId: string, start: Date, end: Date): number {
  return entries.filter((entry) => {
    const eventAt = new Date(entry.eventAt).getTime();
    return entry.categoryIds.includes(categoryId) && eventAt >= start.getTime() && eventAt <= end.getTime();
  }).length;
}

export function categoryTrends(entries: JournalEntry[], categories: JournalCategory[], range: TrendRange, now = new Date()): CategoryTrend[] {
  const currentStart = startOfLocalDay(now);
  currentStart.setDate(currentStart.getDate() - (range - 1));
  const end = startOfLocalDay(now);
  end.setDate(end.getDate() + 1);
  end.setMilliseconds(-1);
  const previousEnd = new Date(currentStart);
  previousEnd.setMilliseconds(-1);
  const previousStart = new Date(currentStart);
  previousStart.setDate(previousStart.getDate() - range);
  return categories
    .map((category) => {
      const currentCount = countInWindow(entries, category.id, currentStart, end);
      const previousCount = countInWindow(entries, category.id, previousStart, previousEnd);
      return { category, currentCount, previousCount, change: currentCount - previousCount };
    })
    .sort((left, right) => right.currentCount - left.currentCount || left.category.name.localeCompare(right.category.name));
}

export function dailyActivity(entries: JournalEntry[], categoryId: string, range: TrendRange, now = new Date()): DailyActivity[] {
  const firstDay = startOfLocalDay(now);
  firstDay.setDate(firstDay.getDate() - (range - 1));
  const counts = new Map<string, number>();
  const days: DailyActivity[] = [];
  for (let offset = 0; offset < range; offset += 1) {
    const day = new Date(firstDay);
    day.setDate(firstDay.getDate() + offset);
    const key = dayKey(day);
    counts.set(key, 0);
    days.push({ day: key, count: 0 });
  }
  for (const entry of entries) {
    if (!entry.categoryIds.includes(categoryId)) continue;
    const key = dayKey(new Date(entry.eventAt));
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return days.map((day) => ({ ...day, count: counts.get(day.day) ?? 0 }));
}

export function allDailyActivity(entries: JournalEntry[], range: TrendRange, now = new Date()): DailyActivity[] {
  const firstDay = startOfLocalDay(now);
  firstDay.setDate(firstDay.getDate() - (range - 1));
  const counts = new Map<string, number>();
  const days: DailyActivity[] = [];
  for (let offset = 0; offset < range; offset += 1) {
    const day = new Date(firstDay);
    day.setDate(firstDay.getDate() + offset);
    const key = dayKey(day);
    counts.set(key, 0);
    days.push({ day: key, count: 0 });
  }
  for (const entry of entries) {
    const key = dayKey(new Date(entry.eventAt));
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return days.map((day) => ({ ...day, count: counts.get(day.day) ?? 0 }));
}
