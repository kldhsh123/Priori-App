import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { useI18n } from "@/i18n/provider";
import { api, errorCode } from "@/lib/api";
import type {
  ActionState,
  Draft,
  MessageAnalysis,
  MessageDetail,
  MessageTranslation,
} from "@/lib/types";
import { theme } from "@/theme";

const TRANSLATE_TARGETS = [
  { value: "Simplified Chinese", short: "中文", label: "简体中文" },
  { value: "English", short: "EN", label: "English" },
  { value: "Japanese", short: "日本語", label: "日本語" },
] as const;

function translateTargetLabel(value: string): string {
  return TRANSLATE_TARGETS.find((item) => item.value === value)?.label ?? value;
}

function sanitizeEmailHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>/gi, "")
    .replace(/<form[\s\S]*?>/gi, "<div>")
    .replace(/<\/form>/gi, "</div>")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript\s*:/gi, "blocked:");
}

function buildResponsiveHtmlDoc(rawHtml: string): string {
  const safeHtml = sanitizeEmailHtml(rawHtml);
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=3" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      overflow-x: hidden;
      background: #ffffff;
      color: #202127;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 15px;
      line-height: 1.65;
      -webkit-text-size-adjust: 100%;
    }
    #priori-mail-wrap {
      width: 100%;
      overflow: hidden;
      position: relative;
    }
    #priori-mail-root {
      box-sizing: border-box;
      word-wrap: break-word;
      overflow-wrap: anywhere;
    }
    img {
      max-width: 100% !important;
      height: auto !important;
    }
    pre, code {
      white-space: pre-wrap !important;
      word-break: break-word !important;
      max-width: 100% !important;
    }
    blockquote {
      margin: 8px 0;
      padding-left: 12px;
      border-left: 3px solid #e7e8eb;
      color: #565963;
    }
    a {
      color: #002fa7;
      word-break: break-word;
    }
  </style>
</head>
<body>
  <div id="priori-mail-wrap">
    <div id="priori-mail-root">${safeHtml}</div>
  </div>
  <script>
    (function() {
      var wrap = document.getElementById('priori-mail-wrap');
      var root = document.getElementById('priori-mail-root');
      var lastSent = 0;

      function fitAndMeasure() {
        if (!root || !wrap) return;
        root.style.transform = 'none';
        root.style.width = 'auto';

        var vw = document.documentElement.clientWidth || window.innerWidth || 360;
        var sw = Math.max(root.scrollWidth, root.offsetWidth, vw);
        var scale = 1;

        if (sw > vw + 2) {
          scale = vw / sw;
          root.style.width = sw + 'px';
          root.style.transformOrigin = 'top left';
          root.style.transform = 'scale(' + scale + ')';
        } else {
          root.style.width = '100%';
        }

        var rawH = Math.max(root.scrollHeight, root.offsetHeight, 60);
        var finalH = Math.ceil(rawH * scale) + 16;
        wrap.style.height = finalH + 'px';

        if (Math.abs(finalH - lastSent) > 2 && window.ReactNativeWebView) {
          lastSent = finalH;
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'height', height: finalH }));
        }
      }

      window.addEventListener('load', fitAndMeasure);
      window.addEventListener('resize', fitAndMeasure);

      var imgs = document.querySelectorAll('img');
      for (var i = 0; i < imgs.length; i++) {
        imgs[i].addEventListener('load', fitAndMeasure);
        imgs[i].addEventListener('error', fitAndMeasure);
      }

      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(fitAndMeasure).observe(root);
      }

      fitAndMeasure();
      setTimeout(fitAndMeasure, 100);
      setTimeout(fitAndMeasure, 350);
      setTimeout(fitAndMeasure, 900);
      setTimeout(fitAndMeasure, 2000);
    })();
  </script>
</body>
</html>`;
}

export default function MessageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, formatDate, locale } = useI18n();
  const [thread, setThread] = useState<MessageDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [plainMode, setPlainMode] = useState(false);
  const [webHeight, setWebHeight] = useState(260);
  const [error, setError] = useState("");
  const [translateTarget, setTranslateTarget] = useState("");
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState<MessageTranslation | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);

  const effectiveTarget =
    translateTarget || (locale === "zh-CN" ? "Simplified Chinese" : "English");

  const messageId = Number(id);
  const selected = thread.find((m) => m.id === messageId) ?? thread[thread.length - 1] ?? null;

  const load = useCallback(async () => {
    if (!messageId) return;
    setLoading(true);
    setError("");
    try {
      const items = await api<MessageDetail[]>(`/messages/${messageId}/thread`);
      setThread(items);
      const current = items.find((m) => m.id === messageId) ?? items[items.length - 1];
      if (current && !current.is_read) {
        void api(`/messages/${current.id}`, {
          method: "PATCH",
          body: JSON.stringify({ is_read: true }),
        }).catch(() => {});
      }
      if (current && !current.body_html) {
        void api<MessageDetail>(`/messages/${current.id}/refresh-html`, {
          method: "POST",
        })
          .then((refreshed) => {
            if (refreshed?.body_html) {
              setThread((prev) =>
                prev.map((m) => (m.id === refreshed.id ? { ...m, body_html: refreshed.body_html } : m))
              );
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setLoading(false);
    }
  }, [messageId]);

  useEffect(() => {
    setWebHeight(260);
    setTranslation(null);
    setShowTranslation(false);
    void load();
  }, [load]);

  async function setActionState(state: ActionState) {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await api<MessageAnalysis>(`/ai/messages/${selected.id}/analysis`, {
        method: "PATCH",
        body: JSON.stringify({ action_state: state }),
      });
      setThread((prev) => prev.map((m) => (m.id === selected.id ? { ...m, analysis: updated } : m)));
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function reanalyze() {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await api<MessageAnalysis>(`/ai/messages/${selected.id}/analyze`, {
        method: "POST",
      });
      setThread((prev) => prev.map((m) => (m.id === selected.id ? { ...m, analysis: updated } : m)));
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function generateAiDraft() {
    if (!selected) return;
    setBusy(true);
    try {
      const draft = await api<Draft>(`/ai/messages/${selected.id}/reply-draft`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      router.push({
        pathname: "/compose",
        params: {
          draftId: String(draft.id),
          mailboxId: String(draft.mailbox_id),
          to: draft.recipients.join(", "),
          subject: draft.subject,
          body: draft.body,
        },
      } as never);
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function translateSelected() {
    if (!selected) return;
    setTranslating(true);
    setError("");
    try {
      const res = await api<MessageTranslation>(`/ai/messages/${selected.id}/translate`, {
        method: "POST",
        body: JSON.stringify({ target_language: effectiveTarget }),
      });
      setTranslation(res);
      setShowTranslation(true);
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setTranslating(false);
    }
  }

  function openReply(all = false) {
    if (!selected) return;
    const to = selected.reply_to.length ? selected.reply_to : [selected.sender_email];
    const subject = /^re:/i.test(selected.subject) ? selected.subject : `Re: ${selected.subject}`;
    router.push({
      pathname: "/compose",
      params: {
        mailboxId: String(selected.mailbox_id),
        replyMessageId: String(selected.id),
        to: to.join(", "),
        cc: all ? selected.cc.join(", ") : "",
        subject,
        body: "",
      },
    } as never);
  }

  const htmlDoc = useMemo(
    () => (selected?.body_html ? buildResponsiveHtmlDoc(selected.body_html) : null),
    [selected?.body_html]
  );

  function handleWebMessage(event: WebViewMessageEvent) {
    try {
      const parsed = JSON.parse(event.nativeEvent.data) as { type?: string; height?: number };
      if (parsed?.type === "height" && typeof parsed.height === "number" && parsed.height > 20) {
        setWebHeight(Math.min(Math.max(parsed.height, 80), 20000));
      }
    } catch {
      // Ignore malformed messages
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  if (!selected) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ? t(`error.${error}`) : t("inbox.empty")}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {error ? <Text style={styles.error}>{t(`error.${error}`)}</Text> : null}

      <Text style={styles.subject}>{selected.subject || t("inbox.noSubject")}</Text>

      <View style={styles.aiCard}>
        <View style={styles.aiHeader}>
          <Text style={styles.aiTitle}>{t("reader.aiTitle")}</Text>
          {selected.analysis?.priority ? (
            <Text style={styles.pill}>{t(`priority.${selected.analysis.priority}`)}</Text>
          ) : null}
          {selected.analysis?.category ? (
            <Text style={styles.pill}>{t(`category.${selected.analysis.category}`)}</Text>
          ) : null}
        </View>
        {selected.analysis?.summary ? (
          <Text style={styles.aiText}>
            {t("reader.summary")}: {selected.analysis.summary}
          </Text>
        ) : null}
        {selected.analysis?.reason ? (
          <Text style={styles.aiMuted}>
            {t("reader.reason")}: {selected.analysis.reason}
          </Text>
        ) : null}
        <View style={styles.actionRow}>
          {selected.analysis?.action_state !== "done" ? (
            <Pressable style={styles.smallBtn} disabled={busy} onPress={() => void setActionState("done")}>
              <Text style={styles.smallBtnText}>{t("reader.markDone")}</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.smallBtn} disabled={busy} onPress={() => void setActionState("needs_reply")}>
              <Text style={styles.smallBtnText}>{t("reader.reopen")}</Text>
            </Pressable>
          )}
          <Pressable style={styles.smallBtn} disabled={busy} onPress={() => void reanalyze()}>
            <Text style={styles.smallBtnText}>{t("reader.reanalyze")}</Text>
          </Pressable>
          <Pressable style={styles.accentSoftBtn} disabled={busy} onPress={() => void generateAiDraft()}>
            <Text style={styles.accentSoftBtnText}>{t("reader.aiDraft")}</Text>
          </Pressable>
        </View>
        <View style={styles.translateRow}>
          {TRANSLATE_TARGETS.map((lang) => {
            const active = effectiveTarget === lang.value;
            return (
              <Pressable
                key={lang.value}
                style={[styles.langChip, active && styles.langChipActive]}
                disabled={translating}
                onPress={() => setTranslateTarget(lang.value)}
              >
                <Text style={[styles.langChipText, active && styles.langChipTextActive]}>
                  {lang.short}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            style={styles.accentSoftBtn}
            disabled={busy || translating}
            onPress={() => void translateSelected()}
          >
            <Text style={styles.accentSoftBtnText}>
              {translating ? t("reader.translating") : t("reader.translate")}
            </Text>
          </Pressable>
          {translation ? (
            <Pressable
              style={styles.smallBtn}
              onPress={() => setShowTranslation((prev) => !prev)}
            >
              <Text style={styles.smallBtnText}>
                {t(showTranslation ? "reader.showOriginal" : "reader.showTranslation")}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.metaBox}>
        <Text style={styles.sender}>
          {selected.sender_name || selected.sender_email} &lt;{selected.sender_email}&gt;
        </Text>
        <Text style={styles.meta}>{formatDate(selected.received_at)}</Text>
      </View>

      {translation && !showTranslation ? (
        <View style={styles.translationCollapsedBar}>
          <Text style={styles.translationBadge}>
            {t("reader.translatedTo", {
              language: translateTargetLabel(translation.target_language),
            })}
          </Text>
          <Pressable onPress={() => setShowTranslation(true)}>
            <Text style={styles.smallBtnText}>{t("reader.showTranslation")}</Text>
          </Pressable>
        </View>
      ) : null}

      {translation && showTranslation ? (
        <View style={styles.translationCard}>
          <View style={styles.translationHeader}>
            <Text style={styles.translationBadge}>
              {t("reader.translatedTo", {
                language: translateTargetLabel(translation.target_language),
              })}
              {translation.model_name ? ` · ${translation.model_name}` : ""}
            </Text>
            <Pressable onPress={() => setShowTranslation(false)}>
              <Text style={styles.smallBtnText}>{t("reader.showOriginal")}</Text>
            </Pressable>
          </View>
          {translation.subject ? (
            <Text selectable style={styles.translationSubject}>
              {translation.subject}
            </Text>
          ) : null}
          {translation.truncated ? (
            <Text style={styles.aiMuted}>{t("reader.truncated")}</Text>
          ) : null}
          <Text selectable style={styles.body}>
            {translation.body}
          </Text>
        </View>
      ) : htmlDoc && !plainMode && Platform.OS !== "web" ? (
        <View style={[styles.webViewSeamless, { height: webHeight }]}>
          <WebView
            key={`mail-html-${selected.id}`}
            originWhitelist={["*"]}
            source={{ html: htmlDoc }}
            javaScriptEnabled
            domStorageEnabled={false}
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            mixedContentMode="always"
            onMessage={handleWebMessage}
            onShouldStartLoadWithRequest={(req) => {
              if (
                req.url.startsWith("http://") ||
                req.url.startsWith("https://") ||
                req.url.startsWith("mailto:")
              ) {
                void Linking.openURL(req.url).catch(() => {});
                return false;
              }
              return true;
            }}
            style={styles.webViewInner}
          />
        </View>
      ) : (
        <Text selectable style={styles.body}>
          {selected.body}
        </Text>
      )}

      <View style={styles.footerRow}>
        <Pressable style={styles.replyBtn} onPress={() => openReply(false)}>
          <Text style={styles.replyBtnText}>{t("reader.reply")}</Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={() => openReply(true)}>
          <Text style={styles.secondaryBtnText}>{t("reader.replyAll")}</Text>
        </Pressable>
        {selected.body_html ? (
          <Pressable style={styles.secondaryBtn} onPress={() => setPlainMode(!plainMode)}>
            <Text style={styles.secondaryBtnText}>
              {t(plainMode ? "reader.viewHtml" : "reader.viewPlain")}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.background },
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 16, gap: 14, paddingBottom: 44 },
  subject: { fontSize: 20, fontWeight: "600", color: theme.foreground, lineHeight: 27 },
  error: { color: theme.danger, backgroundColor: theme.dangerSoft, padding: 10, fontSize: 12 },
  aiCard: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#fbfdff",
    borderRadius: 6,
    padding: 14,
    gap: 8,
  },
  aiHeader: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  aiTitle: { fontSize: 13, fontWeight: "600", color: theme.accent },
  pill: {
    fontSize: 11,
    color: theme.accent,
    backgroundColor: theme.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 3,
    overflow: "hidden",
  },
  aiText: { fontSize: 13, color: theme.foreground, lineHeight: 20 },
  aiMuted: { fontSize: 12, color: theme.muted, lineHeight: 18 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  smallBtn: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.background,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
  },
  smallBtnText: { fontSize: 12, color: theme.accent },
  accentSoftBtn: {
    backgroundColor: theme.accentSoft,
    borderWidth: 1,
    borderColor: "#c5d1f5",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
  },
  accentSoftBtnText: { fontSize: 12, color: theme.accent, fontWeight: "600" },
  translateRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.line,
  },
  langChip: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.background,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 4,
  },
  langChipActive: {
    borderColor: theme.accent,
    backgroundColor: theme.accentSoft,
  },
  langChipText: { fontSize: 11, color: theme.muted },
  langChipTextActive: { color: theme.accent, fontWeight: "600" },
  translationCollapsedBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#fbfdff",
    borderRadius: 6,
  },
  translationCard: {
    borderWidth: 1,
    borderColor: theme.line,
    borderLeftWidth: 3,
    borderLeftColor: theme.accent,
    backgroundColor: "#fbfdff",
    borderRadius: 6,
    padding: 14,
    gap: 10,
  },
  translationHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  translationBadge: { fontSize: 12, color: theme.accent, fontWeight: "600" },
  translationSubject: { fontSize: 16, fontWeight: "600", color: theme.foreground, lineHeight: 22 },
  metaBox: { borderBottomWidth: 1, borderBottomColor: theme.line, paddingBottom: 10, gap: 4 },
  sender: { fontSize: 13, fontWeight: "600", color: theme.foreground },
  meta: { fontSize: 11, color: theme.muted },
  webViewSeamless: {
    width: "100%",
    backgroundColor: "transparent",
    overflow: "hidden",
  },
  webViewInner: {
    flex: 1,
    backgroundColor: "transparent",
  },
  body: { fontSize: 15, lineHeight: 24, color: theme.foreground },
  footerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.line,
  },
  replyBtn: {
    backgroundColor: theme.accentSoft,
    borderWidth: 1,
    borderColor: "#b8c7f4",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 6,
  },
  replyBtnText: { color: theme.accent, fontSize: 13, fontWeight: "600" },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.background,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
  },
  secondaryBtnText: { color: theme.foreground, fontSize: 13 },
});
