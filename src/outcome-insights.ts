import { JournalCategory, JournalEntry, OutcomeCheckIn, OutcomePhase } from "./journal-storage";
import { describeAverageOutcome, outcomeTrend, OutcomeTrend, OutcomeTrendRange } from "./outcome-trends";

export const MIN_PATTERN_RESPONSES = 5;
export const MIN_CHANGE_RESPONSES_PER_WINDOW = 3;

export type OutcomeDirection = "positive" | "negative" | "neutral" | "mixed";
export type EvidenceDepth = "Early" | "Building" | "Established";

export type CategoryOutcomeInsight = {
  category: JournalCategory;
  phase: OutcomePhase;
  direction: OutcomeDirection;
  evidenceDepth: EvidenceDepth;
  headline: string;
  detail: string;
  numericCount: number;
  dominantCount: number;
  dominantRate: number;
  average: number;
  responseRate: number | null;
  score: number;
  trend: OutcomeTrend;
};

export type PhaseComparisonInsight = {
  headline: string;
  detail: string;
  immediateAverage: number;
  delayedAverage: number;
};

export type OutcomeChangeInsight = {
  headline: string;
  detail: string;
  recentAverage: number;
  earlierAverage: number;
  recentCount: number;
  earlierCount: number;
};

export type InsightProgress = { category: JournalCategory; numericCount: number; needed: number };

export function evidenceDepth(numericCount: number): EvidenceDepth {
  if (numericCount >= 15) return "Established";
  if (numericCount >= 8) return "Building";
  return "Early";
}

export function outcomeDirection(trend: OutcomeTrend): OutcomeDirection {
  if (trend.numericCount === 0 || trend.average === null) return "mixed";
  const betterRate = trend.betterCount / trend.numericCount;
  const worseRate = trend.worseCount / trend.numericCount;
  const sameRate = trend.sameCount / trend.numericCount;
  if (betterRate >= 0.6 && trend.average >= 0.35) return "positive";
  if (worseRate >= 0.6 && trend.average <= -0.35) return "negative";
  if (sameRate >= 0.5 && Math.abs(trend.average) <= 0.35) return "neutral";
  return "mixed";
}

function timingLabel(phase: OutcomePhase): string {
  return phase === "immediate" ? "right-after" : "later";
}

export function categoryOutcomeInsight(entries: JournalEntry[], checkIns: OutcomeCheckIn[], category: JournalCategory, phase: OutcomePhase, range: OutcomeTrendRange, now = new Date()): CategoryOutcomeInsight | null {
  const trend = outcomeTrend(entries, checkIns, category.id, phase, range, now);
  if (trend.numericCount < MIN_PATTERN_RESPONSES || trend.average === null) return null;
  const direction = outcomeDirection(trend);
  const dominantCount = direction === "positive" ? trend.betterCount : direction === "negative" ? trend.worseCount : direction === "neutral" ? trend.sameCount : Math.max(trend.betterCount, trend.sameCount, trend.worseCount);
  const dominantRate = dominantCount / trend.numericCount;
  const timing = timingLabel(phase);
  const headline = direction === "positive"
    ? `${category.name} was followed by feeling better in ${trend.betterCount} of ${trend.numericCount} ${timing} check-ins.`
    : direction === "negative"
      ? `${category.name} was followed by feeling worse in ${trend.worseCount} of ${trend.numericCount} ${timing} check-ins.`
      : direction === "neutral"
        ? `${category.name} was followed by feeling about the same in ${trend.sameCount} of ${trend.numericCount} ${timing} check-ins.`
        : `${category.name} had mixed ${timing} outcomes.`;
  const detail = direction === "mixed"
    ? `${trend.betterCount} better · ${trend.sameCount} same · ${trend.worseCount} worse`
    : `${Math.round(dominantRate * 100)}% ${direction === "positive" ? "better" : direction === "negative" ? "worse" : "about the same"} · average ${describeAverageOutcome(trend.average)}`;
  const directionWeight = direction === "positive" || direction === "negative" ? 1 : direction === "mixed" ? 0.35 : 0.2;
  const score = directionWeight * Math.abs(trend.average || 0.2) * Math.sqrt(trend.numericCount);
  return { category, phase, direction, evidenceDepth: evidenceDepth(trend.numericCount), headline, detail, numericCount: trend.numericCount, dominantCount, dominantRate, average: trend.average, responseRate: trend.responseRate, score, trend };
}

export function categoryOutcomeInsights(entries: JournalEntry[], checkIns: OutcomeCheckIn[], categories: JournalCategory[], phase: OutcomePhase, range: OutcomeTrendRange, now = new Date()): CategoryOutcomeInsight[] {
  return categories
    .map((category) => categoryOutcomeInsight(entries, checkIns, category, phase, range, now))
    .filter((insight): insight is CategoryOutcomeInsight => insight !== null)
    .sort((left, right) => right.score - left.score || right.numericCount - left.numericCount || left.category.name.localeCompare(right.category.name));
}

export function phaseComparisonInsight(entries: JournalEntry[], checkIns: OutcomeCheckIn[], category: JournalCategory, range: OutcomeTrendRange, now = new Date()): PhaseComparisonInsight | null {
  const immediate = outcomeTrend(entries, checkIns, category.id, "immediate", range, now);
  const delayed = outcomeTrend(entries, checkIns, category.id, "delayed", range, now);
  if (immediate.numericCount < MIN_PATTERN_RESPONSES || delayed.numericCount < MIN_PATTERN_RESPONSES || immediate.average === null || delayed.average === null) return null;
  if (Math.abs(immediate.average - delayed.average) < 0.75) return null;
  return {
    headline: `${category.name} shifted from ${describeAverageOutcome(immediate.average)} right after to ${describeAverageOutcome(delayed.average)} later.`,
    detail: `${immediate.numericCount} right-after and ${delayed.numericCount} later responses`,
    immediateAverage: immediate.average,
    delayedAverage: delayed.average,
  };
}

export function outcomeChangeInsight(entries: JournalEntry[], checkIns: OutcomeCheckIn[], category: JournalCategory, phase: OutcomePhase, range: OutcomeTrendRange, now = new Date()): OutcomeChangeInsight | null {
  const end = new Date(now);
  end.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() + 1);
  const start = new Date(end);
  start.setDate(start.getDate() - range);
  const midpoint = new Date(start.getTime() + (end.getTime() - start.getTime()) / 2);
  const earlierEntryIds = new Set(entries.filter((entry) => entry.categoryIds.includes(category.id) && Date.parse(entry.eventAt) >= start.getTime() && Date.parse(entry.eventAt) < midpoint.getTime()).map((entry) => entry.id));
  const recentEntryIds = new Set(entries.filter((entry) => entry.categoryIds.includes(category.id) && Date.parse(entry.eventAt) >= midpoint.getTime() && Date.parse(entry.eventAt) < end.getTime()).map((entry) => entry.id));
  const valuesFor = (entryIds: Set<string>) => checkIns.filter((checkIn) => checkIn.phase === phase && checkIn.status === "answered" && checkIn.overall !== null && !checkIn.excludedFromAnalysis && entryIds.has(checkIn.entryId)).map((checkIn) => checkIn.overall!);
  const earlier = valuesFor(earlierEntryIds);
  const recent = valuesFor(recentEntryIds);
  if (earlier.length < MIN_CHANGE_RESPONSES_PER_WINDOW || recent.length < MIN_CHANGE_RESPONSES_PER_WINDOW) return null;
  const earlierAverage = earlier.reduce<number>((sum, value) => sum + value, 0) / earlier.length;
  const recentAverage = recent.reduce<number>((sum, value) => sum + value, 0) / recent.length;
  if (Math.abs(recentAverage - earlierAverage) < 0.5) return null;
  const timing = phase === "immediate" ? "right-after" : "later";
  return {
    headline: `${category.name}'s recent ${timing} responses were ${recentAverage > earlierAverage ? "more positive" : "more negative"} than earlier in this period.`,
    detail: `Recent: ${describeAverageOutcome(recentAverage)} (${recent.length}) · Earlier: ${describeAverageOutcome(earlierAverage)} (${earlier.length})`,
    recentAverage,
    earlierAverage,
    recentCount: recent.length,
    earlierCount: earlier.length,
  };
}

export function closestInsightProgress(entries: JournalEntry[], checkIns: OutcomeCheckIn[], categories: JournalCategory[], phase: OutcomePhase, range: OutcomeTrendRange, now = new Date()): InsightProgress | null {
  const candidates = categories.map((category) => ({ category, trend: outcomeTrend(entries, checkIns, category.id, phase, range, now) }))
    .filter(({ trend }) => trend.numericCount < MIN_PATTERN_RESPONSES && trend.logCount > 0)
    .sort((left, right) => right.trend.numericCount - left.trend.numericCount || left.category.name.localeCompare(right.category.name));
  const closest = candidates[0];
  return closest ? { category: closest.category, numericCount: closest.trend.numericCount, needed: MIN_PATTERN_RESPONSES - closest.trend.numericCount } : null;
}
