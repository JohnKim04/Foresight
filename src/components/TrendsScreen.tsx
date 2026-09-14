import { useMemo } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { activityBuckets, categoryTrends, entriesInActivityBuckets, periodComparison, TrendGranularity, TrendRange } from "../category-trends";
import { formatLogListDate } from "../journal-format";
import { JournalSnapshot, OutcomePhase } from "../journal-storage";
import { OutcomeTrendsView } from "./OutcomeTrendsView";

export type TrendsView = "activity" | "outcomes";

export function TrendsScreen({ journal, range, selectedCategoryId, granularity, view, outcomePhase, onRangeChange, onCategoryChange, onGranularityChange, onViewChange, onOutcomePhaseChange, onOpenEntry }: {
  journal: JournalSnapshot;
  range: TrendRange;
  selectedCategoryId: string | null;
  granularity: TrendGranularity;
  view: TrendsView;
  outcomePhase: OutcomePhase;
  onRangeChange: (range: TrendRange) => void;
  onCategoryChange: (id: string | null) => void;
  onGranularityChange: (granularity: TrendGranularity) => void;
  onViewChange: (view: TrendsView) => void;
  onOutcomePhaseChange: (phase: OutcomePhase) => void;
  onOpenEntry: (id: string) => void;
}) {
  const categoryExists = selectedCategoryId === null || journal.categories.some((category) => category.id === selectedCategoryId);
  const displayedCategoryId = categoryExists ? selectedCategoryId : null;
  const selectedCategory = displayedCategoryId ? journal.categories.find((category) => category.id === displayedCategoryId) ?? null : null;
  const buckets = useMemo(() => activityBuckets(journal.entries, displayedCategoryId, granularity), [displayedCategoryId, granularity, journal.entries]);
  const scopedEntries = useMemo(() => entriesInActivityBuckets(journal.entries, displayedCategoryId, granularity), [displayedCategoryId, granularity, journal.entries]);
  const allScopedEntries = useMemo(() => entriesInActivityBuckets(journal.entries, null, granularity), [granularity, journal.entries]);
  const categoryRows = useMemo(() => journal.categories.map((category) => ({ category, count: allScopedEntries.filter((entry) => entry.categoryIds.includes(category.id)).length })).filter((row) => row.count > 0).sort((left, right) => right.count - left.count || left.category.name.localeCompare(right.category.name)), [allScopedEntries, journal.categories]);
  const week = useMemo(() => periodComparison(journal.entries, displayedCategoryId, "week"), [displayedCategoryId, journal.entries]);
  const month = useMemo(() => periodComparison(journal.entries, displayedCategoryId, "month"), [displayedCategoryId, journal.entries]);
  const activePeriods = buckets.filter((bucket) => bucket.count > 0).length;
  const average = buckets.length > 0 ? scopedEntries.length / buckets.length : 0;
  const maxBucket = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const recentSources = scopedEntries.slice(0, 5);
  const outcomeRows = useMemo(() => categoryTrends(journal.entries, journal.categories, range).filter((trend) => trend.currentCount > 0), [journal.categories, journal.entries, range]);
  const outcomeCategory = displayedCategoryId ? journal.categories.find((category) => category.id === displayedCategoryId) ?? null : null;

  return <>
    <View style={styles.intro}><Text style={styles.kicker}>Personal evidence</Text><Text style={styles.title}>Patterns</Text><Text style={styles.subtitle}>Counts show what you logged. Outcomes show how you said it affected you.</Text></View>
    <View style={styles.viewRow}>{(["activity", "outcomes"] as TrendsView[]).map((nextView) => <Pressable key={nextView} accessibilityState={{ selected: view === nextView }} onPress={() => onViewChange(nextView)} style={[styles.view, view === nextView && styles.viewSelected]}><Text style={[styles.viewText, view === nextView && styles.viewTextSelected]}>{nextView === "activity" ? "Activity" : "Outcomes"}</Text></Pressable>)}</View>
    {view === "activity" ? <>
      <View style={styles.card}><Text style={styles.eyebrow}>Overview</Text><Text style={styles.cardTitle}>{selectedCategory?.name ?? "All logs"}</Text><View style={styles.comparisonRow}><Comparison label="This week" comparison={week} /><Comparison label="This month" comparison={month} /></View></View>
      <View style={styles.card}><View style={styles.cardHeader}><View><Text style={styles.eyebrow}>Cadence</Text><Text style={styles.cardTitle}>{granularity === "week" ? "Last 8 weeks" : "Last 6 months"}</Text></View><View style={styles.granularityToggle}>{(["week", "month"] as TrendGranularity[]).map((next) => <Pressable key={next} accessibilityState={{ selected: granularity === next }} onPress={() => onGranularityChange(next)} style={[styles.granularityButton, granularity === next && styles.granularitySelected]}><Text style={[styles.granularityText, granularity === next && styles.granularityTextSelected]}>{next === "week" ? "Weeks" : "Months"}</Text></Pressable>)}</View></View><View style={styles.bucketChart}>{buckets.map((bucket) => <View key={bucket.key} style={styles.bucket}><Text style={styles.bucketCount}>{bucket.count || ""}</Text><View style={styles.barTrack}><View style={[styles.bar, { height: `${(bucket.count / maxBucket) * 100}%` }]} /></View><Text numberOfLines={1} style={styles.bucketLabel}>{bucket.label}</Text></View>)}</View><Text style={styles.chartCaption}>{scopedEntries.length === 0 ? "No logs in this window." : `${scopedEntries.length} ${scopedEntries.length === 1 ? "log" : "logs"} across ${activePeriods} of ${buckets.length} ${granularity === "week" ? "weeks" : "months"} · ${average.toFixed(1)} average`}</Text></View>
      <View style={styles.card}><Text style={styles.eyebrow}>Drill down</Text><Text style={styles.cardTitle}>Choose a category</Text><CategoryRow label="All logs" count={allScopedEntries.length} selected={!displayedCategoryId} onPress={() => onCategoryChange(null)} />{categoryRows.map((row) => <CategoryRow key={row.category.id} label={`${row.category.name}${row.category.archivedAt ? " · archived" : ""}`} count={row.count} selected={displayedCategoryId === row.category.id} onPress={() => onCategoryChange(row.category.id)} />)}</View>
      {selectedCategory && recentSources.length > 0 ? <View style={styles.card}><Text style={styles.eyebrow}>Recent in category</Text><Text style={styles.cardTitle}>{selectedCategory.name}</Text>{recentSources.map((entry) => <Pressable key={entry.id} accessibilityLabel={`Open ${selectedCategory.name} log from ${formatLogListDate(entry.eventAt)}`} onPress={() => onOpenEntry(entry.id)} style={styles.source}><View style={styles.sourceCopy}><Text style={styles.sourceDate}>{formatLogListDate(entry.eventAt)}</Text><Text numberOfLines={2} style={styles.sourceBody}>{entry.body}</Text></View><Text style={styles.chevron}>›</Text></Pressable>)}</View> : null}
    </> : <>
      <View style={styles.rangeRow}>{([30, 90] as TrendRange[]).map((nextRange) => <Pressable key={nextRange} accessibilityState={{ selected: range === nextRange }} onPress={() => onRangeChange(nextRange)} style={[styles.range, range === nextRange && styles.rangeSelected]}><Text style={[styles.rangeText, range === nextRange && styles.rangeTextSelected]}>Last {nextRange} days</Text></Pressable>)}</View>
      <View style={styles.card}><Text style={styles.eyebrow}>Category</Text><Text style={styles.cardTitle}>Choose what to review</Text>{outcomeRows.length === 0 ? <Text style={styles.emptyText}>No categorized logs in this period yet.</Text> : outcomeRows.map((trend) => <CategoryRow key={trend.category.id} label={`${trend.category.name}${trend.category.archivedAt ? " · archived" : ""}`} count={trend.currentCount} selected={displayedCategoryId === trend.category.id} onPress={() => onCategoryChange(trend.category.id)} />)}</View>
      <OutcomeTrendsView journal={journal} category={outcomeCategory} range={range === 7 ? 30 : range} phase={outcomePhase} onRangeChange={onRangeChange} onPhaseChange={onOutcomePhaseChange} onOpenEntry={onOpenEntry} />
    </>}
  </>;
}

function Comparison({ label, comparison }: { label: string; comparison: ReturnType<typeof periodComparison> }) {
  const change = comparison.change === 0 ? "Same as prior" : `${comparison.change > 0 ? "+" : ""}${comparison.change} vs prior`;
  return <View style={styles.comparison}><Text style={styles.comparisonValue}>{comparison.currentCount}</Text><Text style={styles.comparisonLabel}>{label}</Text><Text style={styles.comparisonChange}>{change}</Text></View>;
}

function CategoryRow({ label, count, selected, onPress }: { label: string; count: number; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityState={{ selected }} onPress={onPress} style={[styles.trendRow, selected && styles.trendRowSelected]}><Text style={styles.trendName}>{label}</Text><View style={styles.rowCount}><Text style={styles.trendCount}>{count}</Text><Text style={styles.chevron}>›</Text></View></Pressable>;
}

const colors = { surface: "#FFFEFA", ink: "#20231F", muted: "#667067", line: "#D9DDD5", sage: "#55715F", sageDark: "#34503F" };
const styles = StyleSheet.create({
  intro: { gap: 6, paddingBottom: 4, paddingTop: 10 }, kicker: { color: colors.sageDark, fontSize: 11, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase" }, eyebrow: { color: colors.sageDark, fontSize: 11, fontWeight: "800", letterSpacing: 1.35, textTransform: "uppercase" }, title: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 42, letterSpacing: -1.5, lineHeight: 48 }, subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 }, viewRow: { backgroundColor: "#E6E8E2", borderRadius: 12, flexDirection: "row", padding: 3 }, view: { alignItems: "center", borderRadius: 9, flex: 1, paddingVertical: 9 }, viewSelected: { backgroundColor: colors.surface }, viewText: { color: colors.muted, fontSize: 14, fontWeight: "700" }, viewTextSelected: { color: colors.ink },
  card: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 18, borderWidth: 1, gap: 12, padding: 20 }, cardHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", gap: 12 }, cardTitle: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 24, letterSpacing: -0.4, lineHeight: 30 }, comparisonRow: { flexDirection: "row", gap: 10 }, comparison: { backgroundColor: "#EDF1EA", borderRadius: 12, flex: 1, gap: 2, padding: 14 }, comparisonValue: { color: colors.sageDark, fontSize: 28, fontWeight: "800" }, comparisonLabel: { color: colors.ink, fontSize: 13, fontWeight: "800" }, comparisonChange: { color: colors.muted, fontSize: 11, marginTop: 2 }, granularityToggle: { backgroundColor: "#E6E8E2", borderRadius: 9, flexDirection: "row", padding: 3 }, granularityButton: { borderRadius: 7, paddingHorizontal: 9, paddingVertical: 7 }, granularitySelected: { backgroundColor: colors.surface }, granularityText: { color: colors.muted, fontSize: 11, fontWeight: "800" }, granularityTextSelected: { color: colors.ink },
  bucketChart: { alignItems: "flex-end", flexDirection: "row", gap: 5, height: 150 }, bucket: { alignItems: "center", flex: 1, height: "100%", justifyContent: "flex-end" }, bucketCount: { color: colors.sageDark, fontSize: 10, fontWeight: "800", height: 15 }, barTrack: { backgroundColor: "#E7ECE4", borderRadius: 5, flex: 1, justifyContent: "flex-end", overflow: "hidden", width: "100%" }, bar: { backgroundColor: colors.sage, borderRadius: 5, minHeight: 0 }, bucketLabel: { color: colors.muted, fontSize: 9, marginTop: 5, textAlign: "center", width: "100%" }, chartCaption: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  trendRow: { alignItems: "center", borderTopColor: colors.line, borderTopWidth: 1, flexDirection: "row", justifyContent: "space-between", marginTop: 1, minHeight: 48, paddingTop: 10 }, trendRowSelected: { backgroundColor: "#F0F5EE", marginHorizontal: -8, paddingHorizontal: 8 }, trendName: { color: colors.ink, flex: 1, fontSize: 14, fontWeight: "800" }, rowCount: { alignItems: "center", flexDirection: "row", gap: 7 }, trendCount: { color: colors.sageDark, fontSize: 18, fontWeight: "800" }, chevron: { color: colors.sageDark, fontSize: 23 }, source: { alignItems: "center", borderTopColor: colors.line, borderTopWidth: 1, flexDirection: "row", justifyContent: "space-between", paddingTop: 12 }, sourceCopy: { flex: 1, paddingRight: 12 }, sourceDate: { color: colors.sageDark, fontSize: 12, fontWeight: "800" }, sourceBody: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 3 },
  rangeRow: { flexDirection: "row", gap: 8 }, range: { alignItems: "center", backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 100, borderWidth: 1, flex: 1, paddingVertical: 10 }, rangeSelected: { backgroundColor: colors.sageDark, borderColor: colors.sageDark }, rangeText: { color: colors.ink, fontSize: 14, fontWeight: "800" }, rangeTextSelected: { color: "#FFFFFF" }, emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: "center" },
});
