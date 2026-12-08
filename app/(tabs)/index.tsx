import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ComposeIcon, SearchIcon } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { api, errorCode } from "@/lib/api";
import { getSyncCursor, setSyncCursor } from "@/lib/storage";
import type { Message, MessageChanges, MessagePage } from "@/lib/types";
import { theme } from "@/theme";

export default function InboxScreen() {
  const { t, formatDate } = useI18n();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (incremental = false) => {
    setRefreshing(true);
    setError("");
    try {
      if (incremental && !search.trim()) {
        const since = await getSyncCursor();
        const delta = await api<MessageChanges>(
          since ? `/messages/changes?since=${encodeURIComponent(since)}` : "/messages/changes"
        );
        await setSyncCursor(delta.server_time);
        if (delta.items.length > 0) {
          setMessages((prev) => {
            const byId = new Map(prev.map((m) => [m.id, m]));
            for (const item of delta.items) byId.set(item.id, item);
            return Array.from(byId.values()).sort(
              (a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime()
            );
          });
          return;
        }
      }
      const params = new URLSearchParams({ view: "inbox", page: "1", limit: "40", q: search.trim() });
      const page = await api<MessagePage>(`/messages?${params}`);
      setMessages(page.items);
      await setSyncCursor(new Date().toISOString());
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => void load(false), 200);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        <SearchIcon size={16} color={theme.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder={t("inbox.search")}
          placeholderTextColor={theme.muted}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {error ? <Text style={styles.error}>{t(`error.${error}`)}</Text> : null}

      <FlatList
        data={messages}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        ListEmptyComponent={<Text style={styles.empty}>{t("inbox.empty")}</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, !item.is_read && styles.unreadRow]}
            onPress={() => router.push(`/message/${item.id}` as never)}
          >
            <View style={styles.rowTop}>
              <Text style={[styles.sender, !item.is_read && styles.bold]} numberOfLines={1}>
                {item.sender_name || item.sender_email || t("inbox.unknownSender")}
              </Text>
              <Text style={styles.time}>{formatDate(item.received_at)}</Text>
            </View>
            <Text style={[styles.subject, !item.is_read && styles.bold]} numberOfLines={2}>
              {item.subject || t("inbox.noSubject")}
            </Text>
            <View style={styles.pills}>
              {item.analysis?.priority ? (
                <Text
                  style={[
                    styles.pill,
                    item.analysis.priority === "urgent" && styles.pillUrgent,
                    item.analysis.priority === "high" && styles.pillHigh,
                  ]}
                >
                  {t(`priority.${item.analysis.priority}`)}
                </Text>
              ) : null}
              {item.analysis?.action_state && item.analysis.action_state !== "none" ? (
                <Text style={styles.pill}>{t(`action.${item.analysis.action_state}`)}</Text>
              ) : null}
            </View>
          </Pressable>
        )}
      />

      <Pressable style={styles.fab} onPress={() => router.push("/compose" as never)}>
        <ComposeIcon size={17} color={theme.accent} />
        <Text style={styles.fabLabel}>{t("inbox.compose")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    backgroundColor: theme.surface,
  },
  searchInput: { flex: 1, fontSize: 13, color: theme.foreground },
  error: { color: theme.danger, padding: 12, fontSize: 12, backgroundColor: theme.dangerSoft },
  empty: { textAlign: "center", color: theme.muted, marginTop: 48, fontSize: 13 },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    gap: 6,
  },
  unreadRow: { backgroundColor: "#fbfdff" },
  rowTop: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  sender: { fontSize: 13, color: theme.foreground, flex: 1 },
  time: { fontSize: 11, color: theme.muted },
  subject: { fontSize: 14, color: theme.foreground, lineHeight: 20 },
  bold: { fontWeight: "600" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  pill: {
    fontSize: 11,
    color: theme.muted,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 3,
    overflow: "hidden",
  },
  pillUrgent: { color: theme.danger, borderColor: theme.danger, backgroundColor: theme.dangerSoft },
  pillHigh: { color: theme.accent, borderColor: theme.accent, backgroundColor: theme.accentSoft },
  fab: {
    position: "absolute",
    right: 18,
    bottom: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 24,
    backgroundColor: theme.background,
    borderWidth: 1,
    borderColor: "#c5d1f5",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  fabLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.accent,
  },
});
