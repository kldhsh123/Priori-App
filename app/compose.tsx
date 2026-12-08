import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SendIcon } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { api, errorCode } from "@/lib/api";
import type { Draft, Mailbox } from "@/lib/types";
import { theme } from "@/theme";

export default function ComposeScreen() {
  const params = useLocalSearchParams<{
    draftId?: string;
    mailboxId?: string;
    replyMessageId?: string;
    to?: string;
    cc?: string;
    subject?: string;
    body?: string;
  }>();
  const router = useRouter();
  const { t } = useI18n();
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [mailboxId, setMailboxId] = useState<number>(Number(params.mailboxId || 0));
  const [draftId, setDraftId] = useState<number | null>(params.draftId ? Number(params.draftId) : null);
  const [to, setTo] = useState(params.to ?? "");
  const [cc, setCc] = useState(params.cc ?? "");
  const [subject, setSubject] = useState(params.subject ?? "");
  const [body, setBody] = useState(params.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void api<Mailbox[]>("/mailboxes").then((list) => {
      setMailboxes(list);
      if (!mailboxId && list[0]) setMailboxId(list[0].id);
    });
  }, [mailboxId]);

  function splitEmails(raw: string): string[] {
    return raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  async function saveDraft(): Promise<Draft | null> {
    if (!mailboxId) return null;
    const payload = {
      mailbox_id: mailboxId,
      reply_message_id: params.replyMessageId ? Number(params.replyMessageId) : null,
      recipients: splitEmails(to),
      cc: splitEmails(cc),
      subject,
      body,
    };
    const saved = draftId
      ? await api<Draft>(`/drafts/${draftId}`, { method: "PUT", body: JSON.stringify(payload) })
      : await api<Draft>("/drafts", { method: "POST", body: JSON.stringify(payload) });
    setDraftId(saved.id);
    return saved;
  }

  async function handleSave() {
    setBusy(true);
    setError("");
    try {
      await saveDraft();
      setNotice("compose.saved");
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSend() {
    setBusy(true);
    setError("");
    try {
      const saved = await saveDraft();
      if (!saved) return;
      await api(`/drafts/${saved.id}/send`, { method: "POST" });
      router.back();
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{t("compose.title")}</Text>
      {error ? <Text style={styles.error}>{t(`error.${error}`)}</Text> : null}
      {notice ? <Text style={styles.notice}>{t(notice)}</Text> : null}

      {mailboxes.length > 1 ? (
        <View style={styles.chips}>
          {mailboxes.map((mb) => (
            <Pressable
              key={mb.id}
              style={[styles.chip, mailboxId === mb.id && styles.chipActive]}
              onPress={() => setMailboxId(mb.id)}
            >
              <Text style={[styles.chipText, mailboxId === mb.id && styles.chipTextActive]}>
                {mb.email}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Text style={styles.label}>{t("compose.to")}</Text>
      <TextInput style={styles.input} autoCapitalize="none" value={to} onChangeText={setTo} />

      <Text style={styles.label}>{t("compose.cc")}</Text>
      <TextInput style={styles.input} autoCapitalize="none" value={cc} onChangeText={setCc} />

      <Text style={styles.label}>{t("compose.subject")}</Text>
      <TextInput style={styles.input} value={subject} onChangeText={setSubject} />

      <Text style={styles.label}>{t("compose.body")}</Text>
      <TextInput
        style={[styles.input, styles.textarea]}
        multiline
        textAlignVertical="top"
        value={body}
        onChangeText={setBody}
      />

      <View style={styles.actions}>
        <Pressable style={styles.secondaryBtn} disabled={busy} onPress={() => void handleSave()}>
          <Text style={styles.secondaryText}>{t("compose.saveDraft")}</Text>
        </Pressable>
        <Pressable style={styles.primaryBtn} disabled={busy} onPress={() => void handleSend()}>
          <SendIcon size={15} color={theme.accent} />
          <Text style={styles.primaryText}>{busy ? t("loading") : t("compose.send")}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 16, gap: 10 },
  title: { fontSize: 18, fontWeight: "600", color: theme.foreground },
  label: { fontSize: 12, color: theme.muted, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.foreground,
  },
  textarea: { minHeight: 200 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 4,
  },
  chipActive: { borderColor: theme.accent, backgroundColor: theme.accentSoft },
  chipText: { fontSize: 12, color: theme.muted },
  chipTextActive: { color: theme.accent, fontWeight: "600" },
  error: { color: theme.danger, backgroundColor: theme.dangerSoft, padding: 10, fontSize: 12 },
  notice: { color: theme.accent, backgroundColor: theme.accentSoft, padding: 10, fontSize: 12 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 12 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.accentSoft,
    borderWidth: 1,
    borderColor: "#b8c7f4",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 6,
  },
  primaryText: { color: theme.accent, fontSize: 13, fontWeight: "600" },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: theme.line,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 4,
  },
  secondaryText: { color: theme.foreground, fontSize: 13 },
});
