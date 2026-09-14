import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatLogDateTime } from "../journal-format";
import { formatOutcomeSummary } from "../outcome-format";
import { JournalEntry, JournalSnapshot, OutcomeCheckIn } from "../journal-storage";

export function LogDetailScreen({ entry, journal, immediateCheckIn, delayedCheckIn, status, onBack, onEdit, onDelete, onCheckIn, onScheduleCheckIn, onUpdateDelayedCheckIn, onRescheduleCheckIn, onRemoveCheckIn, onRemoveDelayedCheckIn }: {
  entry: JournalEntry;
  journal: JournalSnapshot;
  immediateCheckIn: OutcomeCheckIn | null;
  delayedCheckIn: OutcomeCheckIn | null;
  status: string;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCheckIn: () => void;
  onScheduleCheckIn: () => void;
  onUpdateDelayedCheckIn: () => void;
  onRescheduleCheckIn: () => void;
  onRemoveCheckIn: () => void;
  onRemoveDelayedCheckIn: () => void;
}) {
  const categories = new Map(journal.categories.map((category) => [category.id, category]));
  return <ScrollView contentContainerStyle={styles.content}>
    <View style={styles.header}><Pressable accessibilityLabel="Back to journal" onPress={onBack} style={styles.backButton}><Text style={styles.backText}>‹ Journal</Text></Pressable><Text style={styles.eyebrow}>Saved log</Text></View>
    {status ? <Text accessibilityLiveRegion="polite" style={styles.status}>{status}</Text> : null}
    <View style={styles.card}>
      <Text style={styles.date}>{formatLogDateTime(entry.eventAt)}</Text>
      {entry.categoryIds.length > 0 && <View style={styles.chips}>{entry.categoryIds.map((id) => { const category = categories.get(id); return category ? <View key={id} style={styles.chip}><Text style={styles.chipText}>{category.name}{category.archivedAt ? " (archived)" : ""}</Text></View> : null; })}</View>}
      <Text style={styles.body}>{entry.body}</Text>
      <Text style={styles.meta}>Created {formatLogDateTime(entry.createdAt)}{"\n"}Updated {formatLogDateTime(entry.updatedAt)}</Text>
      <Pressable accessibilityLabel="Edit log" onPress={onEdit} style={styles.editButton}><Text style={styles.editButtonText}>Edit log</Text></Pressable>
    </View>
    <View style={styles.outcomeCard}>
      <Text style={styles.eyebrow}>Overall feeling</Text>
      {immediateCheckIn ? <>
        <Text style={styles.outcomeTitle}>{formatOutcomeSummary(immediateCheckIn)}</Text>
        {immediateCheckIn.note ? <Text style={styles.outcomeNote}>{immediateCheckIn.note}</Text> : null}
        {immediateCheckIn.excludedFromAnalysis ? <Text style={styles.excluded}>Left out of pattern summaries</Text> : null}
        <View style={styles.outcomeActions}>
          <Pressable accessibilityLabel="Update overall feeling" onPress={onCheckIn} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Update feeling</Text></Pressable>
          <Pressable accessibilityLabel="Remove overall feeling" onPress={onRemoveCheckIn} style={styles.removeButton}><Text style={styles.removeButtonText}>Remove</Text></Pressable>
        </View>
      </> : <>
        <Text style={styles.outcomeTitle}>No check-in</Text>
        <Text style={styles.outcomeText}>Add an overall rating.</Text>
        <Pressable accessibilityLabel="Check in on overall feeling" onPress={onCheckIn} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Check in now</Text></Pressable>
      </>}
    </View>
    <View style={styles.followUpCard}>
      <Text style={styles.eyebrow}>Later check-in</Text>
      {delayedCheckIn?.status === "pending" ? <>
        <Text style={styles.outcomeTitle}>Scheduled</Text>
        <Text style={styles.outcomeText}>Due {formatLogDateTime(delayedCheckIn.dueAt!)}</Text>
        <View style={styles.outcomeActions}><Pressable accessibilityLabel="Reschedule later check-in" onPress={onRescheduleCheckIn} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Reschedule</Text></Pressable><Pressable accessibilityLabel="Cancel later check-in" onPress={onRemoveDelayedCheckIn} style={styles.removeButton}><Text style={styles.removeButtonText}>Cancel</Text></Pressable></View>
      </> : delayedCheckIn ? <>
        <Text style={styles.outcomeTitle}>{delayedCheckIn.status === "skipped" ? "Skipped" : formatOutcomeSummary(delayedCheckIn)}</Text>
        <Text style={styles.outcomeText}>{delayedCheckIn.status === "skipped" ? `Skipped ${formatLogDateTime(delayedCheckIn.updatedAt)}` : `Answered ${formatLogDateTime(delayedCheckIn.answeredAt!)}`}</Text>
        {delayedCheckIn.note ? <Text style={styles.outcomeNote}>{delayedCheckIn.note}</Text> : null}
        {delayedCheckIn.excludedFromAnalysis ? <Text style={styles.excluded}>Left out of pattern summaries</Text> : null}
        <View style={styles.outcomeActions}><Pressable accessibilityLabel="Update later check-in" onPress={onUpdateDelayedCheckIn} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{delayedCheckIn.status === "skipped" ? "Answer now" : "Update response"}</Text></Pressable><Pressable accessibilityLabel="Schedule another later check-in" onPress={onScheduleCheckIn} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Check in again</Text></Pressable></View>
      </> : <>
        <Text style={styles.outcomeTitle}>No scheduled check-in</Text>
        <Text style={styles.outcomeText}>Choose a time to rate this log later.</Text>
        <Pressable accessibilityLabel="Schedule a later check-in" onPress={onScheduleCheckIn} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Check in later</Text></Pressable>
      </>}
    </View>
    <Pressable accessibilityLabel="Delete log" onPress={onDelete} style={styles.deleteButton}><Text style={styles.deleteButtonText}>Delete log</Text></Pressable>
  </ScrollView>;
}

const colors = { surface: "#FFFEFA", ink: "#20231F", muted: "#667067", line: "#D9DDD5", sageDark: "#34503F" };
const styles = StyleSheet.create({
  content: { gap: 18, padding: 20, paddingBottom: 56 }, header: { gap: 14 }, backButton: { alignSelf: "flex-start", paddingVertical: 6 }, backText: { color: colors.sageDark, fontSize: 15, fontWeight: "800" }, eyebrow: { color: colors.sageDark, fontSize: 11, fontWeight: "800", letterSpacing: 1.35, textTransform: "uppercase" }, status: { color: colors.sageDark, fontSize: 13, lineHeight: 18 }, card: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 18, borderWidth: 1, gap: 16, padding: 20 }, date: { color: colors.sageDark, fontFamily: "Georgia", fontSize: 23, lineHeight: 30 }, body: { color: colors.ink, fontFamily: "Georgia", fontSize: 21, lineHeight: 32 }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, chip: { backgroundColor: "#E8EEE7", borderRadius: 100, paddingHorizontal: 12, paddingVertical: 8 }, chipText: { color: colors.sageDark, fontSize: 13, fontWeight: "800" }, meta: { borderTopColor: colors.line, borderTopWidth: 1, color: colors.muted, fontSize: 12, lineHeight: 18, paddingTop: 14 }, editButton: { alignItems: "center", backgroundColor: colors.sageDark, borderRadius: 100, minHeight: 46, justifyContent: "center", paddingHorizontal: 18 }, editButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" }, outcomeCard: { backgroundColor: "#EDEFE9", borderRadius: 18, gap: 10, padding: 20 }, followUpCard: { backgroundColor: "#F2F0E9", borderRadius: 18, gap: 10, padding: 20 }, outcomeTitle: { color: colors.ink, fontFamily: "Georgia", fontSize: 24, lineHeight: 30 }, outcomeText: { color: colors.muted, fontSize: 14, lineHeight: 20 }, outcomeNote: { color: colors.ink, fontSize: 15, fontStyle: "italic", lineHeight: 22 }, excluded: { color: colors.muted, fontSize: 12, fontStyle: "italic" }, outcomeActions: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, secondaryButton: { alignItems: "center", backgroundColor: colors.surface, borderColor: "#BFC8BF", borderRadius: 100, borderWidth: 1, flexGrow: 1, justifyContent: "center", minHeight: 43, paddingHorizontal: 14 }, secondaryButtonText: { color: colors.sageDark, fontSize: 13, fontWeight: "800" }, removeButton: { alignItems: "center", justifyContent: "center", paddingHorizontal: 8 }, removeButtonText: { color: "#714F20", fontSize: 14, fontWeight: "800" }, deleteButton: { alignItems: "center", alignSelf: "center", paddingHorizontal: 16, paddingVertical: 10 }, deleteButtonText: { color: "#714F20", fontSize: 13, fontWeight: "800" },
});
