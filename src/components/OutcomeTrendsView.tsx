import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatLogListDate } from "../journal-format";
import { categoryOutcomeInsight, MIN_PATTERN_RESPONSES, outcomeChangeInsight, phaseComparisonInsight } from "../outcome-insights";
import { describeAverageOutcome, outcomeTrend, OutcomeTrendRange } from "../outcome-trends";
import { formatOutcomeValue } from "../outcome-format";
import { JournalCategory, JournalEntry, JournalSnapshot, OutcomeCheckIn, OutcomePhase } from "../journal-storage";

type SourceRecord = { entry: JournalEntry; checkIn: OutcomeCheckIn };

export function OutcomeTrendsView({ journal, category, range, phase, onOpenEntry }: {
  journal: JournalSnapshot;
  category: JournalCategory | null;
  range: OutcomeTrendRange;
  phase: OutcomePhase;
  onOpenEntry: (entryId: string) => void;
}) {
  if (!category) return <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Choose a category</Text><Text style={styles.emptyText}>Select a category to see its evidence and source logs.</Text></View>;
  const trend = outcomeTrend(journal.entries, journal.outcomeCheckIns, category.id, phase, range);
  const insight = categoryOutcomeInsight(journal.entries, journal.outcomeCheckIns, category, phase, range);
  const phaseShift = phaseComparisonInsight(journal.entries, journal.outcomeCheckIns, category, range);
  const change = outcomeChangeInsight(journal.entries, journal.outcomeCheckIns, category, phase, range);
  const sourceEntryIds = new Set(trend.sourceEntryIds);
  const sourceRecords: SourceRecord[] = journal.outcomeCheckIns.filter((checkIn) => sourceEntryIds.has(checkIn.entryId) && checkIn.phase === phase && checkIn.status === "answered" && !checkIn.excludedFromAnalysis).flatMap((checkIn) => {
    const entry = journal.entries.find((item) => item.id === checkIn.entryId);
    return entry ? [{ entry, checkIn }] : [];
  }).sort((left, right) => Date.parse(right.checkIn.answeredAt!) - Date.parse(left.checkIn.answeredAt!));
  return <View style={styles.stack}>
    <OutcomeSummary category={category} trend={trend} insight={insight} phase={phase} range={range} />
    {phaseShift ? <View style={styles.shiftCard}><Text style={styles.eyebrow}>Timing shift</Text><Text style={styles.shiftTitle}>{phaseShift.headline}</Text><Text style={styles.description}>{phaseShift.detail}</Text></View> : null}
    {change ? <View style={styles.changeCard}><Text style={styles.eyebrow}>Changing over time</Text><Text style={styles.shiftTitle}>{change.headline}</Text><Text style={styles.description}>{change.detail}</Text></View> : null}
    {sourceRecords.length > 0 ? <SourceLogs records={sourceRecords} onOpenEntry={onOpenEntry} /> : null}
  </View>;
}

function OutcomeSummary({ category, trend, insight, phase, range }: { category: JournalCategory; trend: ReturnType<typeof outcomeTrend>; insight: ReturnType<typeof categoryOutcomeInsight>; phase: OutcomePhase; range: OutcomeTrendRange }) {
  const responseRate = trend.responseRate === null ? null : Math.round(trend.responseRate * 100);
  const phaseLabel = phase === "immediate" ? "right after" : "later";
  const needed = Math.max(0, MIN_PATTERN_RESPONSES - trend.numericCount);
  const total = Math.max(1, trend.numericCount);
  return <View style={styles.card}>
    <View style={styles.headingRow}><View style={styles.headingCopy}><Text style={styles.eyebrow}>Category evidence</Text><Text style={styles.cardTitle}>{category.name}</Text></View>{insight ? <View style={[styles.evidenceBadge, styles[`evidence${insight.evidenceDepth}`]]}><Text style={styles.evidenceText}>{insight.evidenceDepth}</Text></View> : null}</View>
    <Text style={styles.description}>{trend.logCount === 1 ? "1 log" : `${trend.logCount} logs`} in the last {range} days · {phaseLabel}</Text>
    {trend.scheduledCount === 0 ? <Text style={styles.emptyText}>No {phaseLabel} check-ins for these logs.</Text> : <>
      {insight ? <View style={[styles.insight, styles[`insight${insight.direction}`]]}><Text style={styles.insightTitle}>{insight.headline}</Text><Text style={styles.insightDetail}>{insight.detail}</Text></View> : <View style={styles.progressCard}><Text style={styles.progressTitle}>Keep checking in</Text><Text style={styles.progressText}>{needed === 1 ? "1 more numeric response" : `${needed} more numeric responses`} needed before Foresight describes a pattern.</Text><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(100, (trend.numericCount / MIN_PATTERN_RESPONSES) * 100)}%` }]} /></View></View>}
      <View style={styles.stats}><Stat label="Responses" value={`${trend.numericCount}`} /><Stat label="Coverage" value={responseRate === null ? "—" : `${responseRate}%`} /><Stat label="Average" value={trend.average === null ? "—" : describeAverageOutcome(trend.average)} compact /></View>
      <View style={styles.distributionHeader}><Text style={styles.sectionLabel}>Outcome mix</Text><Text style={styles.distributionTotal}>{trend.numericCount} numeric</Text></View>
      <View accessibilityLabel={`${trend.betterCount} better, ${trend.sameCount} same, ${trend.worseCount} worse`} style={styles.distributionBar}><View style={[styles.betterBar, { flex: trend.betterCount / total }]} /><View style={[styles.sameBar, { flex: trend.sameCount / total }]} /><View style={[styles.worseBar, { flex: trend.worseCount / total }]} /></View>
      <View style={styles.distributionLabels}><DistributionLabel color="#55715F" label="Better" count={trend.betterCount} /><DistributionLabel color="#A7ADA6" label="Same" count={trend.sameCount} /><DistributionLabel color="#A56A55" label="Worse" count={trend.worseCount} /></View>
      {trend.notSureCount > 0 || trend.skippedCount > 0 || trend.pendingCount > 0 ? <Text style={styles.detail}>{trend.notSureCount > 0 ? `${trend.notSureCount} unsure · ` : ""}{trend.skippedCount > 0 ? `${trend.skippedCount} skipped · ` : ""}{trend.pendingCount > 0 ? `${trend.pendingCount} pending · ` : ""}not included in the average</Text> : null}
    </>}
  </View>;
}

function SourceLogs({ records, onOpenEntry }: { records: SourceRecord[]; onOpenEntry: (entryId: string) => void }) {
  const visible = records.slice(0, 8);
  return <View style={styles.card}><Text style={styles.eyebrow}>Evidence</Text><Text style={styles.cardTitle}>Source logs</Text><Text style={styles.description}>Showing {visible.length} of {records.length} numeric responses.</Text>{visible.map(({ entry, checkIn }) => <Pressable key={`${entry.id}-${checkIn.id}`} accessibilityLabel={`Open source log from ${formatLogListDate(entry.eventAt)}, ${formatOutcomeValue(checkIn.overall!)}`} onPress={() => onOpenEntry(entry.id)} style={styles.source}><View style={styles.sourceCopy}><View style={styles.sourceMeta}><Text style={styles.sourceDate}>{formatLogListDate(entry.eventAt)}</Text><Text style={[styles.sourceOutcome, checkIn.overall! > 0 ? styles.sourceBetter : checkIn.overall! < 0 ? styles.sourceWorse : styles.sourceSame]}>{formatOutcomeValue(checkIn.overall!)}</Text></View><Text numberOfLines={2} style={styles.sourceBody}>{entry.body}</Text></View><Text style={styles.chevron}>›</Text></Pressable>)}</View>;
}

function Stat({ label, value, compact = false }: { label: string; value: string; compact?: boolean }) {
  return <View style={styles.stat}><Text numberOfLines={compact ? 2 : 1} style={[styles.statValue, compact && styles.statValueCompact]}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}

function DistributionLabel({ color, label, count }: { color: string; label: string; count: number }) {
  return <View style={styles.distributionLabel}><View style={[styles.legendDot, { backgroundColor: color }]} /><Text style={styles.legendText}>{label} {count}</Text></View>;
}

const colors = { surface: "#FFFEFA", ink: "#20231F", muted: "#667067", line: "#D9DDD5", sageDark: "#34503F" };
const styles = StyleSheet.create({
  stack: { gap: 14 }, card: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 18, borderWidth: 1, gap: 12, padding: 20 }, headingRow: { alignItems: "flex-start", flexDirection: "row", justifyContent: "space-between", gap: 12 }, headingCopy: { flex: 1, gap: 5 }, eyebrow: { color: colors.sageDark, fontSize: 11, fontWeight: "800", letterSpacing: 1.35, textTransform: "uppercase" }, cardTitle: { color: colors.ink, fontFamily: "Georgia", fontSize: 25, letterSpacing: -0.45, lineHeight: 30 }, description: { color: colors.muted, fontSize: 13, lineHeight: 19 }, evidenceBadge: { borderRadius: 100, paddingHorizontal: 10, paddingVertical: 6 }, evidenceEarly: { backgroundColor: "#F1EEE3" }, evidenceBuilding: { backgroundColor: "#E8EEE7" }, evidenceEstablished: { backgroundColor: "#DCE8DE" }, evidenceText: { color: colors.sageDark, fontSize: 10, fontWeight: "800", textTransform: "uppercase" }, insight: { borderRadius: 13, gap: 6, padding: 15 }, insightpositive: { backgroundColor: "#E4EEE5" }, insightnegative: { backgroundColor: "#F4E9E3" }, insightneutral: { backgroundColor: "#ECEEEA" }, insightmixed: { backgroundColor: "#F1EDE5" }, insightTitle: { color: colors.ink, fontFamily: "Georgia", fontSize: 18, lineHeight: 26 }, insightDetail: { color: colors.muted, fontSize: 12, fontWeight: "700", lineHeight: 18 }, progressCard: { backgroundColor: "#EEF0EA", borderRadius: 13, gap: 7, padding: 15 }, progressTitle: { color: colors.ink, fontSize: 14, fontWeight: "800" }, progressText: { color: colors.muted, fontSize: 13, lineHeight: 19 }, progressTrack: { backgroundColor: "#D8DDD5", borderRadius: 3, height: 6, overflow: "hidden" }, progressFill: { backgroundColor: colors.sageDark, borderRadius: 3, height: 6 }, stats: { flexDirection: "row", gap: 8 }, stat: { backgroundColor: "#F0F2ED", borderRadius: 10, flex: 1, gap: 3, justifyContent: "center", minHeight: 66, padding: 10 }, statValue: { color: colors.sageDark, fontSize: 18, fontWeight: "800" }, statValueCompact: { fontSize: 12, lineHeight: 16 }, statLabel: { color: colors.muted, fontSize: 10, fontWeight: "700" }, sectionLabel: { color: colors.ink, fontSize: 13, fontWeight: "800" }, distributionHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" }, distributionTotal: { color: colors.muted, fontSize: 11 }, distributionBar: { flexDirection: "row", height: 10, overflow: "hidden", borderRadius: 5 }, betterBar: { backgroundColor: "#55715F" }, sameBar: { backgroundColor: "#A7ADA6" }, worseBar: { backgroundColor: "#A56A55" }, distributionLabels: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, distributionLabel: { alignItems: "center", flexDirection: "row", gap: 5 }, legendDot: { borderRadius: 4, height: 8, width: 8 }, legendText: { color: colors.muted, fontSize: 11, fontWeight: "700" }, detail: { color: colors.muted, fontSize: 11, lineHeight: 17 }, shiftCard: { backgroundColor: "#E8EEE7", borderRadius: 18, gap: 8, padding: 20 }, changeCard: { backgroundColor: "#F1EDE5", borderRadius: 18, gap: 8, padding: 20 }, shiftTitle: { color: colors.ink, fontFamily: "Georgia", fontSize: 20, lineHeight: 28 }, emptyCard: { alignItems: "center", backgroundColor: "#EDEFE9", borderRadius: 18, gap: 8, justifyContent: "center", minHeight: 160, padding: 24 }, emptyTitle: { color: colors.ink, fontFamily: "Georgia", fontSize: 22 }, emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: "center" }, source: { alignItems: "center", borderTopColor: colors.line, borderTopWidth: 1, flexDirection: "row", justifyContent: "space-between", paddingTop: 12 }, sourceCopy: { flex: 1, paddingRight: 10 }, sourceMeta: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", gap: 8 }, sourceDate: { color: colors.sageDark, fontSize: 12, fontWeight: "800" }, sourceOutcome: { borderRadius: 100, fontSize: 10, fontWeight: "800", overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4 }, sourceBetter: { backgroundColor: "#E4EEE5", color: "#34503F" }, sourceSame: { backgroundColor: "#ECEEEA", color: "#5F675F" }, sourceWorse: { backgroundColor: "#F4E9E3", color: "#7A4938" }, sourceBody: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 5 }, chevron: { color: colors.sageDark, fontSize: 24 },
});
