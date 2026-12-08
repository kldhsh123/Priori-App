import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useI18n } from "@/i18n/provider";
import { api, errorCode } from "@/lib/api";
import type { Message, MessagePage } from "@/lib/types";
import { theme } from "@/theme";

type Filter = "all" | "needs_reply" | "waiting_reply" | "has_deadline";

export default function PendingScreen() {
  const { t, formatDate } = useI18n();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [messages, setMessages] = useState<Message[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      const page = await api<MessagePage>(
        `/messages?view=pending&action_filter=${filter}&page=1&limit=40`
      );
      setMessages(page.items);
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View style={styles.container}>
      <View style={styles.chips}>
        {(["all", "needs_reply", "waiting_reply", "has_deadline"] as const).map((item) => (
          <Pressable
            key={item}
            style={[styles.chip, filter === item && styles.chipActive]}
            onPress={() => setFilter(item)}
          >
            <Text style={[styles.chipText, filter === item && styles.chipTextActive]}>
              {t(`pending.${item}`)}
            </Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={styles.error}>{t(`error.${error}`)}</Text> : null}

      <FlatList
        data={messages}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} />}
        ListEmptyComponent={<Text style={styles.empty}>{t("inbox.empty")}</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => router.push(`/message/${item.id}` as never)}
          >
            <View style={styles.rowTop}>
              <Text style={styles.sender} numberOfLines={1}>
                {item.sender_name || item.sender_email || t("inbox.unknownSender")}
              </Text>
              <Text style={styles.time}>{formatDate(item.received_at)}</Text>
            </View>
            <Text style={styles.subject} numberOfLines={2}>
              {item.subject || t("inbox.noSubject")}
            </Text>
            {item.analysis?.summary ? (
              <Text style={styles.summary} numberOfLines={2}>
                {item.analysis.summary}
              </Text>
            ) : null}
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    backgroundColor: theme.surface,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.background,
  },
  chipActive: { borderColor: theme.accent, backgroundColor: theme.accentSoft },
  chipText: { fontSize: 12, color: theme.muted },
  chipTextActive: { color: theme.accent, fontWeight: "600" },
  error: { color: theme.danger, padding: 12, fontSize: 12, backgroundColor: theme.dangerSoft },
  empty: { textAlign: "center", color: theme.muted, marginTop: 48, fontSize: 13 },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    gap: 5,
  },
  rowTop: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  sender: { fontSize: 13, fontWeight: "600", color: theme.foreground, flex: 1 },
  time: { fontSize: 11, color: theme.muted },
  subject: { fontSize: 14, color: theme.foreground },
  summary: { fontSize: 12, color: theme.muted, lineHeight: 18 },
});
