import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { DateTimePickerChangeEvent } from "@react-native-community/datetimepicker";
import { TrendGranularity, TrendRange } from "./src/category-trends";
import { JournalScreen } from "./src/components/JournalScreen";
import { CheckInQueueScreen } from "./src/components/CheckInQueueScreen";
import { LogComposerScreen, PickerMode } from "./src/components/LogComposerScreen";
import { LogDetailScreen } from "./src/components/LogDetailScreen";
import { OutcomeCheckInScreen, OutcomeResponse } from "./src/components/OutcomeCheckInScreen";
import { ScheduleCheckInScreen } from "./src/components/ScheduleCheckInScreen";
import { ScreenTabs } from "./src/components/ScreenTabs";
import { TrendsScreen, TrendsView } from "./src/components/TrendsScreen";
import { createJournalController } from "./src/journal-controller";
import { JournalCheckInFilter, JournalView } from "./src/journal-discovery";
import { JournalRoute, journalRoute, leaveFocusedRoute, openDetail, openEditComposer, openNewComposer, openOutcomeCheckIn, openScheduleCheckIn, resolveRoute, routeAfterSave, topLevelRoute } from "./src/journal-navigation";
import { defaultCategories, JournalCategory, JournalEntry, JournalSnapshot, JOURNAL_VERSION, OutcomeCheckIn, OutcomePhase } from "./src/journal-storage";

const blankSnapshot: JournalSnapshot = { version: JOURNAL_VERSION, entries: [], categories: defaultCategories(), outcomeCheckIns: [], recoveryNeeded: false, ignoredEntries: 0 };
const testDataEnabled = __DEV__ || process.env.EXPO_PUBLIC_ENABLE_TEST_DATA === "true";

function makeId(prefix: "entry" | "category" | "outcome"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function responseForCheckIn(checkIn: OutcomeCheckIn | null): OutcomeResponse | null {
  if (checkIn?.status === "answered" && checkIn.overall !== null) {
    return { status: "answered", overall: checkIn.overall };
  }
  return checkIn?.status === "not_sure" ? { status: "not_sure" } : null;
}

export default function App() {
  const controller = useMemo(() => createJournalController({ storage: AsyncStorage, now: () => new Date(), createId: makeId }), []);
  const [journal, setJournal] = useState<JournalSnapshot>(blankSnapshot);
  const [isLoading, setIsLoading] = useState(true);
  const [route, setRoute] = useState<JournalRoute>(journalRoute);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [eventDate, setEventDate] = useState(() => new Date());
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [outcomeNote, setOutcomeNote] = useState("");
  const [outcomeResponse, setOutcomeResponse] = useState<OutcomeResponse | null>(null);
  const [outcomeExcluded, setOutcomeExcluded] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const operationInFlight = useRef(false);
  const [queueNow, setQueueNow] = useState(() => new Date());
  const [historyCategoryId, setHistoryCategoryId] = useState<string | null>(null);
  const [journalQuery, setJournalQuery] = useState("");
  const [journalCheckInFilter, setJournalCheckInFilter] = useState<JournalCheckInFilter>("all");
  const [journalView, setJournalView] = useState<JournalView>("timeline");
  const [trendRange, setTrendRange] = useState<TrendRange>(30);
  const [trendGranularity, setTrendGranularity] = useState<TrendGranularity>("week");
  const [trendCategoryId, setTrendCategoryId] = useState<string | null>(null);
  const [trendsView, setTrendsView] = useState<TrendsView>("outcomes");
  const [outcomePhase, setOutcomePhase] = useState<OutcomePhase>("delayed");
  const [pickerMode, setPickerMode] = useState<PickerMode>(null);
  const [status, setStatus] = useState("");

  const resetComposer = useCallback(() => {
    setEditingId(null);
    setBody("");
    setEventDate(new Date());
    setCategoryIds([]);
    setNewCategoryName("");
    setPickerMode(null);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        setJournal(await controller.load());
      } catch {
        setStatus("Your journal could not be opened. Please try again.");
      } finally {
        setIsLoading(false);
      }
    })();
  }, [controller]);

  useEffect(() => {
    const timer = setInterval(() => setQueueNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const nextRoute = resolveRoute(route, new Set(journal.entries.map((entry) => entry.id)), new Set(journal.outcomeCheckIns.map((checkIn) => checkIn.id)));
    if (nextRoute !== route) {
      setRoute(nextRoute);
      setStatus("That log is no longer available.");
    }
  }, [journal.entries, journal.outcomeCheckIns, route]);

  function cancelComposer() {
    setRoute(leaveFocusedRoute(route));
    resetComposer();
    setStatus("");
  }

  function closeDetail() {
    setRoute(journalRoute);
    setStatus("");
  }

  function closeOutcomeCheckIn() {
    setRoute(leaveFocusedRoute(route));
    setOutcomeNote("");
    setOutcomeResponse(null);
    setOutcomeExcluded(false);
    setStatus("");
  }

  function requestCloseOutcomeCheckIn() {
    if (isWorking || route.screen !== "outcome-check-in") return;
    const original = route.checkInId ? journal.outcomeCheckIns.find((checkIn) => checkIn.id === route.checkInId) ?? null : null;
    const originalResponse = responseForCheckIn(original);
    const responseChanged = originalResponse?.status !== outcomeResponse?.status || (originalResponse?.status === "answered" && outcomeResponse?.status === "answered" && originalResponse.overall !== outcomeResponse.overall);
    const hasChanges = responseChanged || (original?.note ?? "") !== outcomeNote.trim() || (original?.excludedFromAnalysis ?? false) !== outcomeExcluded;
    if (!hasChanges) {
      closeOutcomeCheckIn();
      return;
    }
    Alert.alert("Discard check-in changes?", "Your rating and note have not been saved.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: closeOutcomeCheckIn },
    ]);
  }

  function closeScheduleCheckIn() {
    setRoute(leaveFocusedRoute(route));
    setStatus("");
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (route.screen === "detail") {
        closeDetail();
        return true;
      }
      if (route.screen === "composer") {
        cancelComposer();
        return true;
      }
      if (route.screen === "outcome-check-in") {
        requestCloseOutcomeCheckIn();
        return true;
      }
      if (route.screen === "schedule-check-in") {
        closeScheduleCheckIn();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [isWorking, journal.outcomeCheckIns, outcomeExcluded, outcomeNote, outcomeResponse, route]);

  function openOutcomeCheckInForEntry(entry: JournalEntry) {
    const existing = [...journal.outcomeCheckIns].reverse().find((checkIn) => checkIn.entryId === entry.id && checkIn.phase === "immediate") ?? null;
    setOutcomeNote(existing?.note ?? "");
    setOutcomeResponse(responseForCheckIn(existing));
    setOutcomeExcluded(existing?.excludedFromAnalysis ?? false);
    setStatus("");
    setRoute(openOutcomeCheckIn(entry.id, existing?.id ?? null));
  }

  function openOutcomeCheckInFromQueue(checkIn: OutcomeCheckIn, origin: "detail" | "check-ins" = "check-ins") {
    setOutcomeNote(checkIn.note);
    setOutcomeResponse(responseForCheckIn(checkIn));
    setOutcomeExcluded(checkIn.excludedFromAnalysis);
    setStatus("");
    setRoute(openOutcomeCheckIn(checkIn.entryId, checkIn.id, origin));
  }

  function openScheduleCheckInForEntry(entry: JournalEntry, checkIn: OutcomeCheckIn | null = null, origin: "detail" | "check-ins" = "detail") {
    setStatus("");
    setRoute(openScheduleCheckIn(entry.id, checkIn?.id ?? null, origin));
  }

  async function handleOutcomeResponse(response: OutcomeResponse) {
    if (route.screen !== "outcome-check-in" || operationInFlight.current) return;
    operationInFlight.current = true;
    setIsWorking(true);
    try {
      let next: JournalSnapshot;
      if (route.checkInId) {
        next = await controller.answerOutcomeCheckIn(journal, { id: route.checkInId, ...response, note: outcomeNote, excludedFromAnalysis: outcomeExcluded });
      } else {
        const created = await controller.createOutcomeCheckIn(journal, { entryId: route.entryId, phase: "immediate" });
        next = await controller.answerOutcomeCheckIn(created.journal, { id: created.checkIn.id, ...response, note: outcomeNote, excludedFromAnalysis: outcomeExcluded });
      }
      setJournal(next);
      setOutcomeNote("");
      setOutcomeResponse(null);
      setOutcomeExcluded(false);
      setRoute(route.origin === "detail" ? openDetail(route.entryId) : topLevelRoute("check-ins"));
      setStatus(response.status === "not_sure" ? "Marked as not sure." : "Check-in saved.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save check-in.");
    } finally {
      operationInFlight.current = false;
      setIsWorking(false);
    }
  }

  async function handleScheduleCheckIn(date: Date) {
    if (route.screen !== "schedule-check-in" || operationInFlight.current) return;
    operationInFlight.current = true;
    setIsWorking(true);
    try {
      if (date.getTime() <= Date.now()) throw new Error("Choose a future check-in time.");
      const next = route.checkInId
        ? await controller.rescheduleOutcomeCheckIn(journal, route.checkInId, date.toISOString())
        : (await controller.createOutcomeCheckIn(journal, { entryId: route.entryId, phase: "delayed", dueAt: date.toISOString() })).journal;
      setJournal(next);
      setRoute(route.origin === "detail" ? openDetail(route.entryId) : topLevelRoute("check-ins"));
      setStatus(route.checkInId ? "Check-in rescheduled." : "Check-in scheduled.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not schedule check-in.");
    } finally {
      operationInFlight.current = false;
      setIsWorking(false);
    }
  }

  async function handleSkipDelayedCheckIn(checkIn: OutcomeCheckIn) {
    if (operationInFlight.current) return;
    operationInFlight.current = true;
    setIsWorking(true);
    try {
      setJournal(await controller.skipOutcomeCheckIn(journal, checkIn.id));
      setStatus("Check-in skipped.");
      setRoute(topLevelRoute("check-ins"));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not skip check-in.");
    } finally {
      operationInFlight.current = false;
      setIsWorking(false);
    }
  }

  async function handleSeedDemoCheckIns() {
    if (operationInFlight.current) return;
    operationInFlight.current = true;
    setIsWorking(true);
    try {
      setJournal(await controller.seedDemoCheckIns(journal));
      setQueueNow(new Date());
      setStatus("Sample history added. You can safely run this again.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not add sample check-ins.");
    } finally {
      operationInFlight.current = false;
      setIsWorking(false);
    }
  }

  function confirmRemoveDemoData() {
    Alert.alert("Remove sample history?", "All development fixtures will be removed. Your own logs and check-ins will stay.", [
      { text: "Keep samples", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void handleRemoveDemoData() },
    ]);
  }

  async function handleRemoveDemoData() {
    if (operationInFlight.current) return;
    operationInFlight.current = true;
    setIsWorking(true);
    try {
      setJournal(await controller.removeDemoData(journal));
      setQueueNow(new Date());
      setStatus("Sample history removed. Your own data was kept.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not remove sample history.");
    } finally {
      operationInFlight.current = false;
      setIsWorking(false);
    }
  }

  function confirmSkipDelayedCheckIn(checkIn: OutcomeCheckIn) {
    Alert.alert("Skip this check-in?", "It will stay in recent responses, where you can answer it later.", [
      { text: "Keep", style: "cancel" },
      { text: "Skip", style: "destructive", onPress: () => void handleSkipDelayedCheckIn(checkIn) },
    ]);
  }

  function confirmOutcomeRemoval(entryId: string, checkInId: string) {
    Alert.alert("Remove check-in?", "This removes the check-in. The log stays.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void handleOutcomeRemoval(entryId, checkInId) },
    ]);
  }

  async function handleOutcomeRemoval(entryId: string, checkInId: string) {
    try {
      setJournal(await controller.removeOutcomeCheckIn(journal, checkInId));
      setStatus("Check-in removed.");
      setRoute(openDetail(entryId));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not remove check-in.");
    }
  }

  function confirmLogRemoval(entry: JournalEntry) {
    const checkInCount = journal.outcomeCheckIns.filter((checkIn) => checkIn.entryId === entry.id).length;
    const detail = checkInCount > 0 ? ` Its ${checkInCount === 1 ? "check-in" : `${checkInCount} check-ins`} will also be deleted.` : "";
    Alert.alert("Delete this log?", `This cannot be undone.${detail}`, [
      { text: "Keep log", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void handleLogRemoval(entry.id) },
    ]);
  }

  async function handleLogRemoval(entryId: string) {
    if (operationInFlight.current) return;
    operationInFlight.current = true;
    setIsWorking(true);
    try {
      setJournal(await controller.removeLog(journal, entryId));
      setRoute(journalRoute);
      setStatus("Log deleted.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not delete this log.");
    } finally {
      operationInFlight.current = false;
      setIsWorking(false);
    }
  }

  function openComposerForNewLog() {
    resetComposer();
    setStatus("");
    setRoute(openNewComposer());
  }

  function openComposerForEdit(entry: JournalEntry) {
    setEditingId(entry.id);
    setBody(entry.body);
    setEventDate(new Date(entry.eventAt));
    setCategoryIds(entry.categoryIds);
    setNewCategoryName("");
    setPickerMode(null);
    setStatus("");
    setRoute(openEditComposer(entry.id));
  }

  async function handleSave() {
    if (!body.trim()) return;
    try {
      const next = await controller.saveLog(journal, { id: editingId ?? undefined, body, eventAt: eventDate.toISOString(), categoryIds });
      const savedId = editingId ?? next.entries.find((entry) => !journal.entries.some((existing) => existing.id === entry.id))?.id;
      if (!savedId) throw new Error("Could not find the saved log.");
      setJournal(next);
      resetComposer();
      setRoute(routeAfterSave(savedId));
      setStatus(editingId ? "Log updated." : "Log saved.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save this log.");
    }
  }

  async function handleCreateCategory() {
    try {
      const result = await controller.addCategory(journal, newCategoryName);
      setJournal(result.journal);
      setCategoryIds((current) => [...current, result.category.id]);
      setNewCategoryName("");
      setStatus(`${result.category.name} added to this log.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not create this category.");
    }
  }

  async function handleArchiveCategory(id: string) {
    try {
      setJournal(await controller.archiveCategory(journal, id));
      setCategoryIds((current) => current.filter((categoryId) => categoryId !== id));
      setStatus("Category archived. Existing logs were kept.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not archive this category.");
    }
  }

  function confirmArchive(category: JournalCategory) {
    Alert.alert(`Archive ${category.name}?`, "It will stay on past logs and in Trends, but cannot be selected for new logs.", [
      { text: "Cancel", style: "cancel" },
      { text: "Archive", style: "destructive", onPress: () => void handleArchiveCategory(category.id) },
    ]);
  }

  function handleDateValueChange(_event: DateTimePickerChangeEvent, date: Date) {
    if (Platform.OS === "android" && pickerMode === "date") {
      const next = new Date(eventDate);
      next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
      setEventDate(next);
      setPickerMode("time");
      return;
    }
    if (Platform.OS === "android" && pickerMode === "time") {
      const next = new Date(eventDate);
      next.setHours(date.getHours(), date.getMinutes(), 0, 0);
      setEventDate(next);
      setPickerMode(null);
      return;
    }
    setEventDate(date);
  }

  function handleDatePickerDismiss() {
    if (Platform.OS !== "ios") setPickerMode(null);
  }

  function confirmRecovery() {
    Alert.alert("Start a fresh journal?", "The unreadable data will be kept in a backup, but your visible journal will start empty.", [
      { text: "Cancel", style: "cancel" },
      { text: "Start fresh", style: "destructive", onPress: () => void handleRecovery() },
    ]);
  }

  async function handleRecovery() {
    try {
      setJournal(await controller.recover());
      resetComposer();
      setRoute(journalRoute);
      setStatus("New journal created. Original data was backed up.");
    } catch {
      setStatus("Could not recover the journal. Please try again.");
    }
  }

  const detailEntry = route.screen === "detail" ? journal.entries.find((entry) => entry.id === route.entryId) : null;
  const detailImmediateCheckIn = detailEntry ? [...journal.outcomeCheckIns].reverse().find((checkIn) => checkIn.entryId === detailEntry.id && checkIn.phase === "immediate") ?? null : null;
  const detailDelayedCheckIn = detailEntry ? [...journal.outcomeCheckIns].reverse().find((checkIn) => checkIn.entryId === detailEntry.id && checkIn.phase === "delayed") ?? null : null;
  const outcomeEntry = route.screen === "outcome-check-in" ? journal.entries.find((entry) => entry.id === route.entryId) : null;
  const outcomeCheckIn = route.screen === "outcome-check-in" && route.checkInId ? journal.outcomeCheckIns.find((checkIn) => checkIn.id === route.checkInId) ?? null : null;
  const scheduleEntry = route.screen === "schedule-check-in" ? journal.entries.find((entry) => entry.id === route.entryId) : null;
  const scheduleCheckIn = route.screen === "schedule-check-in" && route.checkInId ? journal.outcomeCheckIns.find((checkIn) => checkIn.id === route.checkInId) ?? null : null;

  if (isLoading) return <SafeAreaProvider><SafeAreaView style={styles.loadingScreen}><StatusBar style="dark" /><ActivityIndicator color={colors.sageDark} /><Text style={styles.loadingText}>Loading…</Text></SafeAreaView></SafeAreaProvider>;

  let content: ReactNode;
  if (route.screen === "detail" && detailEntry) {
    content = <LogDetailScreen entry={detailEntry} journal={journal} immediateCheckIn={detailImmediateCheckIn} delayedCheckIn={detailDelayedCheckIn} status={status} onBack={closeDetail} onEdit={() => openComposerForEdit(detailEntry)} onDelete={() => confirmLogRemoval(detailEntry)} onCheckIn={() => openOutcomeCheckInForEntry(detailEntry)} onScheduleCheckIn={() => openScheduleCheckInForEntry(detailEntry)} onUpdateDelayedCheckIn={() => detailDelayedCheckIn && openOutcomeCheckInFromQueue(detailDelayedCheckIn, "detail")} onRescheduleCheckIn={() => detailDelayedCheckIn && openScheduleCheckInForEntry(detailEntry, detailDelayedCheckIn)} onRemoveCheckIn={() => detailImmediateCheckIn && confirmOutcomeRemoval(detailEntry.id, detailImmediateCheckIn.id)} onRemoveDelayedCheckIn={() => detailDelayedCheckIn && confirmOutcomeRemoval(detailEntry.id, detailDelayedCheckIn.id)} />;
  } else if (route.screen === "outcome-check-in" && outcomeEntry) {
    content = <OutcomeCheckInScreen body={outcomeEntry.body} eventAt={outcomeEntry.eventAt} checkIn={outcomeCheckIn} note={outcomeNote} response={outcomeResponse} excludedFromAnalysis={outcomeExcluded} isSaving={isWorking} status={status} onNoteChange={setOutcomeNote} onResponseChange={setOutcomeResponse} onExcludedFromAnalysisChange={setOutcomeExcluded} onSave={() => outcomeResponse && void handleOutcomeResponse(outcomeResponse)} onBack={requestCloseOutcomeCheckIn} />;
  } else if (route.screen === "schedule-check-in" && scheduleEntry) {
    content = <ScheduleCheckInScreen body={scheduleEntry.body} eventAt={scheduleEntry.eventAt} initialDate={scheduleCheckIn?.dueAt ? new Date(scheduleCheckIn.dueAt) : new Date(Date.now() + 60 * 60 * 1000)} isSaving={isWorking} status={status} onSchedule={(date) => void handleScheduleCheckIn(date)} onBack={closeScheduleCheckIn} />;
  } else if (route.screen === "composer") {
    content = <LogComposerScreen journal={journal} mode={route.mode} body={body} eventDate={eventDate} categoryIds={categoryIds} newCategoryName={newCategoryName} pickerMode={pickerMode} status={status} onBodyChange={setBody} onPickerModeChange={setPickerMode} onDateValueChange={handleDateValueChange} onPickerDismiss={handleDatePickerDismiss} onCategoryToggle={(id) => setCategoryIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])} onNewCategoryNameChange={setNewCategoryName} onCreateCategory={() => void handleCreateCategory()} onArchiveRequest={confirmArchive} onSave={() => void handleSave()} onCancel={cancelComposer} />;
  } else {
    const topLevel = route.screen === "trends" ? "trends" : route.screen === "check-ins" ? "check-ins" : "journal";
    content = <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}><Text style={styles.wordmark}>Foresight</Text></View>
      <ScreenTabs screen={topLevel} onChange={(screen) => { setRoute(topLevelRoute(screen)); setStatus(""); }} />
      {topLevel === "journal" ? <JournalScreen journal={journal} query={journalQuery} historyCategoryId={historyCategoryId} checkInFilter={journalCheckInFilter} view={journalView} status={status} onNewLog={openComposerForNewLog} onQueryChange={setJournalQuery} onHistoryFilterChange={setHistoryCategoryId} onCheckInFilterChange={setJournalCheckInFilter} onViewChange={setJournalView} onOpenEntry={(id) => { setStatus(""); setRoute(openDetail(id)); }} onRecoveryRequest={confirmRecovery} /> : topLevel === "check-ins" ? <CheckInQueueScreen journal={journal} now={queueNow} isSaving={isWorking} status={status} onAnswer={openOutcomeCheckInFromQueue} onOpenEntry={(id) => { setStatus(""); setRoute(openDetail(id)); }} onReschedule={(checkIn) => { const entry = journal.entries.find((item) => item.id === checkIn.entryId); if (entry) openScheduleCheckInForEntry(entry, checkIn, "check-ins"); }} onSkip={confirmSkipDelayedCheckIn} onSeedDemoData={testDataEnabled ? () => void handleSeedDemoCheckIns() : undefined} onRemoveDemoData={testDataEnabled ? confirmRemoveDemoData : undefined} /> : <TrendsScreen journal={journal} range={trendRange} selectedCategoryId={trendCategoryId} granularity={trendGranularity} view={trendsView} outcomePhase={outcomePhase} onRangeChange={setTrendRange} onCategoryChange={setTrendCategoryId} onGranularityChange={setTrendGranularity} onViewChange={(view) => { setTrendsView(view); if (view === "outcomes" && trendRange === 7) setTrendRange(30); }} onOutcomePhaseChange={setOutcomePhase} onOpenEntry={(id) => { setStatus(""); setRoute(openDetail(id)); }} />}
    </ScrollView>;
  }

  return <SafeAreaProvider><SafeAreaView style={styles.screen}><StatusBar style="dark" />{content}</SafeAreaView></SafeAreaProvider>;
}

const colors = { canvas: "#F5F4EF", ink: "#20231F", muted: "#667067", line: "#D9DDD5", sageDark: "#34503F" };
const styles = StyleSheet.create({
  screen: { backgroundColor: colors.canvas, flex: 1 }, loadingScreen: { alignItems: "center", backgroundColor: colors.canvas, flex: 1, gap: 12, justifyContent: "center" }, loadingText: { color: colors.muted, fontSize: 15 }, content: { gap: 20, padding: 20, paddingBottom: 56 }, header: { borderBottomColor: colors.line, borderBottomWidth: 1, paddingBottom: 18 }, wordmark: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 25, fontWeight: "700" },
});
