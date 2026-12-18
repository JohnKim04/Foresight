import { useMemo, useState } from "react";
import DateTimePicker, { DateTimePickerChangeEvent } from "@react-native-community/datetimepicker";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { formatLogAccessibilityDateTime, formatLogListDate } from "../journal-format";
import { calendarDays, entriesForDay, entryCheckInLabel, filterEntriesByDateRange, filterJournalEntries, groupEntriesByDay, JournalCheckInFilter, JournalDateRange, JournalView, localDayKey } from "../journal-discovery";
import { JournalEntry, JournalSnapshot } from "../journal-storage";

type JournalScreenProps = {
  journal: JournalSnapshot;
  query: string;
  historyCategoryId: string | null;
  checkInFilter: JournalCheckInFilter;
  view: JournalView;
  status: string;
  onNewLog: () => void;
  onQueryChange: (query: string) => void;
  onHistoryFilterChange: (id: string | null) => void;
  onCheckInFilterChange: (filter: JournalCheckInFilter) => void;
  onViewChange: (view: JournalView) => void;
  onOpenEntry: (id: string) => void;
  onRecoveryRequest: () => void;
};

function categoryNames(categoryIds: string[], journal: JournalSnapshot): string {
  const names = new Map(journal.categories.map((category) => [category.id, category.name]));
  return categoryIds.map((id) => names.get(id)).filter((name): name is string => Boolean(name)).join(" · ");
}

function displayDay(day: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date(`${day}T12:00:00`));
}

function monthLabel(month: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(month);
}

function startOfDay(value: Date): Date {
  const day = new Date(value);
  day.setHours(0, 0, 0, 0);
  return day;
}

function recentRange(today: Date): JournalDateRange {
  const end = startOfDay(today);
  const start = new Date(end);
  start.setDate(start.getDate() - 29);
  return { start, end };
}

function shortDate(value: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(value);
}

type DateScope = "recent" | "all" | "custom";
type DatePickerTarget = "start" | "end" | null;

export function JournalScreen(props: JournalScreenProps) {
  const [today] = useState(() => startOfDay(new Date()));
  const [dateScope, setDateScope] = useState<DateScope>("recent");
  const [customStart, setCustomStart] = useState(() => recentRange(today).start);
  const [customEnd, setCustomEnd] = useState(() => recentRange(today).end);
  const [datePickerTarget, setDatePickerTarget] = useState<DatePickerTarget>(null);
  const matchingEntries = useMemo(() => filterJournalEntries(props.journal.entries, props.journal.categories, props.journal.outcomeCheckIns, {
    query: props.query,
    categoryId: props.historyCategoryId,
    checkIn: props.checkInFilter,
  }), [props.checkInFilter, props.historyCategoryId, props.journal, props.query]);
  const activeDateRange = useMemo<JournalDateRange | null>(() => dateScope === "all" ? null : dateScope === "recent" ? recentRange(today) : { start: customStart, end: customEnd }, [customEnd, customStart, dateScope, today]);
  const entries = useMemo(() => filterEntriesByDateRange(matchingEntries, activeDateRange), [activeDateRange, matchingEntries]);
  const groups = useMemo(() => groupEntriesByDay(entries), [entries]);
  const [month, setMonth] = useState(() => { const value = new Date(); value.setDate(1); return value; });
  const [selectedDay, setSelectedDay] = useState(() => localDayKey(new Date()));
  const days = useMemo(() => calendarDays(month, entries), [entries, month]);
  const selectedEntries = useMemo(() => entriesForDay(entries, selectedDay), [entries, selectedDay]);
  const hasFilters = Boolean(props.query.trim() || props.historyCategoryId || props.checkInFilter !== "all" || dateScope === "custom");
  const olderLogCount = useMemo(() => activeDateRange ? matchingEntries.filter((entry) => localDayKey(entry.eventAt) < localDayKey(activeDateRange.start)).length : 0, [activeDateRange, matchingEntries]);

  function moveMonth(offset: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(next);
    setSelectedDay(localDayKey(next));
  }

  function resetFilters() {
    props.onQueryChange("");
    props.onHistoryFilterChange(null);
    props.onCheckInFilterChange("all");
    chooseDateScope("recent");
  }

  function chooseDateScope(scope: DateScope) {
    setDateScope(scope);
    if (scope !== "custom") setDatePickerTarget(null);
  }

  function updateCustomDate(target: Exclude<DatePickerTarget, null>, value: Date) {
    const next = startOfDay(value);
    if (target === "start") {
      setCustomStart(next);
      if (next > customEnd) setCustomEnd(next);
    } else {
      setCustomEnd(next);
      if (next < customStart) setCustomStart(next);
    }
  }

  function onDatePickerChange(_event: DateTimePickerChangeEvent, value: Date) {
    if (datePickerTarget) updateCustomDate(datePickerTarget, value);
    if (Platform.OS !== "ios") setDatePickerTarget(null);
  }

  return <>
    <View style={styles.intro}><View style={styles.introCopy}><Text style={styles.kicker}>Consequence journal</Text><Text style={styles.title}>Notice what follows.</Text></View><Pressable accessibilityLabel="Start a new log" onPress={props.onNewLog} style={styles.newLogButton}><Text style={styles.newLogButtonText}>＋</Text></Pressable></View>
    <Text style={styles.subtitle}>Capture what happened now. Reflect on how it affected you later.</Text>
    {props.status ? <Text accessibilityLiveRegion="polite" style={styles.status}>{props.status}</Text> : null}
    <View style={styles.searchCard}>
      <TextInput accessibilityLabel="Search logs" clearButtonMode="while-editing" onChangeText={props.onQueryChange} placeholder="Search words or categories" placeholderTextColor={colors.placeholder} returnKeyType="search" style={styles.searchInput} value={props.query} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}><FilterChip label="All categories" selected={!props.historyCategoryId} onPress={() => props.onHistoryFilterChange(null)} />{props.journal.categories.map((category) => <FilterChip key={category.id} label={`${category.name}${category.archivedAt ? " · archived" : ""}`} selected={props.historyCategoryId === category.id} onPress={() => props.onHistoryFilterChange(category.id)} />)}</ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>{(["all", "none", "scheduled", "answered"] as JournalCheckInFilter[]).map((filter) => <FilterChip key={filter} label={{ all: "Any check-in", none: "No check-in", scheduled: "Scheduled", answered: "Answered" }[filter]} selected={props.checkInFilter === filter} onPress={() => props.onCheckInFilterChange(filter)} />)}</ScrollView>
      <View style={styles.periodHeader}><Text style={styles.periodLabel}>Time period</Text><Text style={styles.periodSummary}>{dateScope === "recent" ? "Last 30 days" : dateScope === "all" ? "All time" : `${shortDate(customStart)} – ${shortDate(customEnd)}`}</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}><FilterChip label="Last 30 days" selected={dateScope === "recent"} onPress={() => chooseDateScope("recent")} /><FilterChip label="All time" selected={dateScope === "all"} onPress={() => chooseDateScope("all")} /><FilterChip label="Custom dates" selected={dateScope === "custom"} onPress={() => chooseDateScope("custom")} /></ScrollView>
      {dateScope === "custom" ? <View style={styles.customRange}><View style={styles.rangeButtonRow}><DateRangeButton label="From" value={customStart} selected={datePickerTarget === "start"} onPress={() => setDatePickerTarget((current) => current === "start" ? null : "start")} /><DateRangeButton label="To" value={customEnd} selected={datePickerTarget === "end"} onPress={() => setDatePickerTarget((current) => current === "end" ? null : "end")} /></View>{datePickerTarget ? <DateTimePicker display={Platform.OS === "ios" ? "inline" : "default"} mode="date" onValueChange={onDatePickerChange} value={datePickerTarget === "start" ? customStart : customEnd} /> : null}</View> : null}
      <View style={styles.resultRow}><Text style={styles.resultCount}>{entries.length === 1 ? "1 log" : `${entries.length} logs`}</Text>{hasFilters ? <Pressable accessibilityLabel="Clear journal filters" onPress={resetFilters}><Text style={styles.clearAction}>Clear filters</Text></Pressable> : null}</View>
    </View>
    <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Journal</Text><View style={styles.viewToggle}>{(["timeline", "calendar"] as JournalView[]).map((view) => <Pressable key={view} accessibilityState={{ selected: props.view === view }} onPress={() => props.onViewChange(view)} style={[styles.viewButton, props.view === view && styles.viewButtonSelected]}><Text style={[styles.viewText, props.view === view && styles.viewTextSelected]}>{view === "timeline" ? "Timeline" : "Calendar"}</Text></Pressable>)}</View></View>
    {props.journal.recoveryNeeded && <View style={styles.warning}><Text style={styles.warningText}>Some journal data could not be read.</Text><Pressable accessibilityLabel="Start a fresh journal" onPress={props.onRecoveryRequest}><Text style={styles.warningAction}>Start a fresh journal</Text></Pressable></View>}
    {entries.length === 0 ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>{matchingEntries.length > 0 ? "No logs in this period" : hasFilters ? "No matching logs" : "Your journal starts here"}</Text><Text style={styles.emptyText}>{matchingEntries.length > 0 ? "Choose a different time period to see those logs." : hasFilters ? "Clear a filter or try a different search." : "Write a quick note about a choice, activity, or moment you may want to understand later."}</Text>{matchingEntries.length > 0 ? <Pressable onPress={() => chooseDateScope("all")} style={styles.emptyAction}><Text style={styles.emptyActionText}>View all logs</Text></Pressable> : hasFilters ? <Pressable onPress={resetFilters} style={styles.emptyAction}><Text style={styles.emptyActionText}>Clear filters</Text></Pressable> : <Pressable onPress={props.onNewLog} style={styles.emptyAction}><Text style={styles.emptyActionText}>Write first log</Text></Pressable>}</View> : props.view === "timeline" ? <View style={styles.timeline}>{groups.map((group) => <View key={group.day} style={styles.dayGroup}><Text style={styles.dayHeading}>{displayDay(group.day)}</Text>{group.entries.map((entry) => <EntryCard key={entry.id} entry={entry} journal={props.journal} onOpen={props.onOpenEntry} />)}</View>)}{dateScope === "recent" && olderLogCount > 0 ? <Pressable accessibilityLabel={`View ${olderLogCount} older logs`} onPress={() => chooseDateScope("all")} style={styles.showOlderButton}><Text style={styles.showOlderText}>View {olderLogCount} older {olderLogCount === 1 ? "log" : "logs"}</Text></Pressable> : null}</View> : <View style={styles.calendarCard}>
      <View style={styles.monthHeader}><Pressable accessibilityLabel="Previous month" onPress={() => moveMonth(-1)} style={styles.monthButton}><Text style={styles.monthButtonText}>‹</Text></Pressable><Text style={styles.monthTitle}>{monthLabel(month)}</Text><Pressable accessibilityLabel="Next month" onPress={() => moveMonth(1)} style={styles.monthButton}><Text style={styles.monthButtonText}>›</Text></Pressable></View>
      <View style={styles.weekRow}>{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>)}</View>
      <View style={styles.calendarGrid}>{days.map((day) => <Pressable key={day.day} accessibilityLabel={`${displayDay(day.day)}, ${day.count} ${day.count === 1 ? "log" : "logs"}`} accessibilityState={{ selected: selectedDay === day.day }} onPress={() => setSelectedDay(day.day)} style={[styles.calendarDay, selectedDay === day.day && styles.calendarDaySelected]}><Text style={[styles.calendarNumber, !day.inMonth && styles.calendarNumberMuted, selectedDay === day.day && styles.calendarNumberSelected]}>{day.date.getDate()}</Text>{day.count > 0 ? <View style={[styles.calendarDot, selectedDay === day.day && styles.calendarDotSelected]} /> : null}</Pressable>)}</View>
      <View style={styles.selectedDay}><Text style={styles.dayHeading}>{displayDay(selectedDay)}</Text>{selectedEntries.length === 0 ? <Text style={styles.noDayEntries}>No matching logs this day.</Text> : selectedEntries.map((entry) => <EntryCard key={entry.id} entry={entry} journal={props.journal} onOpen={props.onOpenEntry} />)}</View>
    </View>}
    {props.journal.ignoredEntries > 0 && <Text style={styles.mutedNotice}>{props.journal.ignoredEntries === 1 ? "One malformed saved item was hidden." : `${props.journal.ignoredEntries} malformed saved items were hidden.`}</Text>}
  </>;
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.filter, selected && styles.filterSelected]}><Text style={[styles.filterText, selected && styles.filterTextSelected]}>{label}</Text></Pressable>;
}

function DateRangeButton({ label, value, selected, onPress }: { label: string; value: Date; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityLabel={`${label} date: ${shortDate(value)}`} accessibilityState={{ selected }} onPress={onPress} style={[styles.rangeButton, selected && styles.rangeButtonSelected]}><Text style={styles.rangeButtonLabel}>{label}</Text><Text style={styles.rangeButtonValue}>{shortDate(value)}</Text></Pressable>;
}

function EntryCard({ entry, journal, onOpen }: { entry: JournalEntry; journal: JournalSnapshot; onOpen: (id: string) => void }) {
  const checkIn = entryCheckInLabel(entry.id, journal.outcomeCheckIns);
  const categories = categoryNames(entry.categoryIds, journal);
  return <Pressable accessibilityLabel={`Open log from ${formatLogAccessibilityDateTime(entry.eventAt)}`} onPress={() => onOpen(entry.id)} style={styles.historyItem}><View style={styles.entryMeta}><Text style={styles.historyDate}>{formatLogListDate(entry.eventAt)}</Text>{checkIn ? <Text style={[styles.checkInBadge, checkIn === "Check-in due" && styles.checkInBadgeDue]}>{checkIn}</Text> : null}</View><Text numberOfLines={3} style={styles.historyPreview}>{entry.body}</Text>{categories ? <Text style={styles.historyCategories}>{categories}</Text> : null}</Pressable>;
}

const colors = { surface: "#FFFEFA", ink: "#20231F", muted: "#667067", line: "#D9DDD5", sageDark: "#34503F", warning: "#714F20", warningBackground: "#FAF2DF", placeholder: "#8A918A" };
const styles = StyleSheet.create({
  intro: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", paddingTop: 10 }, introCopy: { flex: 1, gap: 5 }, kicker: { color: colors.sageDark, fontSize: 11, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase" }, title: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 36, letterSpacing: -1.15, lineHeight: 42 }, subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: -10 }, newLogButton: { alignItems: "center", backgroundColor: colors.sageDark, borderRadius: 18, height: 52, justifyContent: "center", marginLeft: 14, width: 52 }, newLogButtonText: { color: "#FFFFFF", fontSize: 29, fontWeight: "400", lineHeight: 31 }, status: { color: colors.sageDark, fontSize: 13, lineHeight: 18 },
  searchCard: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 18, borderWidth: 1, gap: 10, padding: 14 }, searchInput: { backgroundColor: "#F6F7F3", borderColor: "#CDD3CB", borderRadius: 12, borderWidth: 1, color: colors.ink, fontSize: 15, minHeight: 46, paddingHorizontal: 14 }, filterRow: { gap: 7 }, filter: { borderColor: colors.line, borderRadius: 100, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 7 }, filterSelected: { backgroundColor: colors.sageDark, borderColor: colors.sageDark }, filterText: { color: colors.ink, fontSize: 12, fontWeight: "700" }, filterTextSelected: { color: "#FFFFFF" }, periodHeader: { alignItems: "baseline", flexDirection: "row", justifyContent: "space-between", marginTop: 2 }, periodLabel: { color: colors.ink, fontSize: 13, fontWeight: "800" }, periodSummary: { color: colors.muted, fontSize: 12, fontWeight: "700" }, customRange: { gap: 8 }, rangeButtonRow: { flexDirection: "row", gap: 8 }, rangeButton: { backgroundColor: "#F6F7F3", borderColor: "#CDD3CB", borderRadius: 10, borderWidth: 1, flex: 1, gap: 3, paddingHorizontal: 11, paddingVertical: 9 }, rangeButtonSelected: { borderColor: colors.sageDark, borderWidth: 2, paddingHorizontal: 10, paddingVertical: 8 }, rangeButtonLabel: { color: colors.muted, fontSize: 11, fontWeight: "800", textTransform: "uppercase" }, rangeButtonValue: { color: colors.ink, fontSize: 13, fontWeight: "700" }, resultRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 2 }, resultCount: { color: colors.muted, fontSize: 12, fontWeight: "700" }, clearAction: { color: colors.sageDark, fontSize: 12, fontWeight: "800" },
  sectionHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 4 }, sectionTitle: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 25, letterSpacing: -0.45, lineHeight: 30 }, viewToggle: { backgroundColor: "#E6E8E2", borderRadius: 10, flexDirection: "row", padding: 3 }, viewButton: { borderRadius: 8, paddingHorizontal: 11, paddingVertical: 7 }, viewButtonSelected: { backgroundColor: colors.surface }, viewText: { color: colors.muted, fontSize: 12, fontWeight: "700" }, viewTextSelected: { color: colors.ink },
  warning: { backgroundColor: colors.warningBackground, borderColor: "#E5C887", borderRadius: 11, borderWidth: 1, gap: 6, padding: 14 }, warningText: { color: colors.warning, fontSize: 14, lineHeight: 20 }, warningAction: { color: colors.warning, fontSize: 14, fontWeight: "800", textDecorationLine: "underline" }, emptyCard: { alignItems: "center", backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 18, borderWidth: 1, gap: 10, justifyContent: "center", minHeight: 190, padding: 24 }, emptyTitle: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 22 }, emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: "center" }, emptyAction: { backgroundColor: "#E8EEE7", borderRadius: 100, marginTop: 4, paddingHorizontal: 16, paddingVertical: 10 }, emptyActionText: { color: colors.sageDark, fontSize: 13, fontWeight: "800" },
  timeline: { gap: 18 }, dayGroup: { gap: 8 }, showOlderButton: { alignItems: "center", borderColor: colors.sageDark, borderRadius: 100, borderWidth: 1, justifyContent: "center", minHeight: 44, paddingHorizontal: 16 }, showOlderText: { color: colors.sageDark, fontSize: 14, fontWeight: "800" }, dayHeading: { color: colors.muted, fontSize: 12, fontWeight: "800", letterSpacing: 0.25 }, historyItem: { backgroundColor: colors.surface, borderColor: "#E6E8E2", borderRadius: 14, borderWidth: 1, gap: 7, padding: 15 }, entryMeta: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", gap: 8 }, historyDate: { color: colors.sageDark, flexShrink: 1, fontSize: 12, fontWeight: "800" }, historyPreview: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 17, lineHeight: 24 }, historyCategories: { color: colors.muted, fontSize: 12, fontWeight: "700" }, checkInBadge: { backgroundColor: "#E8EEE7", borderRadius: 100, color: colors.sageDark, fontSize: 10, fontWeight: "800", overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4 }, checkInBadgeDue: { backgroundColor: colors.warningBackground, color: colors.warning },
  calendarCard: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 18, borderWidth: 1, gap: 12, padding: 14 }, monthHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" }, monthButton: { alignItems: "center", borderColor: colors.line, borderRadius: 10, borderWidth: 1, height: 38, justifyContent: "center", width: 38 }, monthButtonText: { color: colors.sageDark, fontSize: 25, lineHeight: 27 }, monthTitle: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 19, fontWeight: "700" }, weekRow: { flexDirection: "row" }, weekday: { color: colors.muted, flex: 1, fontSize: 10, fontWeight: "800", textAlign: "center" }, calendarGrid: { flexDirection: "row", flexWrap: "wrap" }, calendarDay: { alignItems: "center", borderRadius: 10, height: 43, justifyContent: "center", width: "14.2857%" }, calendarDaySelected: { backgroundColor: colors.sageDark }, calendarNumber: { color: colors.ink, fontSize: 13, fontWeight: "700" }, calendarNumberMuted: { color: "#A9AEA8" }, calendarNumberSelected: { color: "#FFFFFF" }, calendarDot: { backgroundColor: colors.sageDark, borderRadius: 2, height: 4, marginTop: 3, width: 4 }, calendarDotSelected: { backgroundColor: "#FFFFFF" }, selectedDay: { borderTopColor: colors.line, borderTopWidth: 1, gap: 8, paddingTop: 14 }, noDayEntries: { color: colors.muted, fontSize: 13, paddingVertical: 10, textAlign: "center" }, mutedNotice: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: "center" },
});
