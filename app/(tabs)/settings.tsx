import React, { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useI18n, type Locale } from "@/i18n/provider";
import { api, errorCode } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { registerForPushNotifications, triggerLocalTestNotification } from "@/lib/push";
import { getPushMode, getRegisteredDeviceId } from "@/lib/storage";
import type { DeviceSession, MobileDevice, Priority, PushPrivacyMode } from "@/lib/types";
import { theme } from "@/theme";

export default function SettingsScreen() {
  const { t, locale, setLocale } = useI18n();
  const { user, serverUrl, signOut } = useAuth();
  const [devices, setDevices] = useState<MobileDevice[]>([]);
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [currentDeviceId, setCurrentDeviceId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const [devList, sessList, localId] = await Promise.all([
        api<MobileDevice[]>("/devices"),
        api<DeviceSession[]>("/devices/sessions"),
        getRegisteredDeviceId(),
      ]);
      setDevices(devList);
      setSessions(sessList);
      setCurrentDeviceId(localId);
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const currentDevice = devices.find((d) => d.id === currentDeviceId) ?? devices[0] ?? null;

  async function registerPush() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const dev = await registerForPushNotifications();
      if (dev) {
        setNotice("settings.pushRegistered");
        await load();
      } else {
        setNotice("settings.pushNotRegistered");
      }
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function updateDevice(patch: { privacy_mode?: PushPrivacyMode; min_priority?: Priority }) {
    if (!currentDevice) return;
    setBusy(true);
    setError("");
    try {
      const updated = await api<MobileDevice>(`/devices/${currentDevice.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function sendTestPush() {
    if (!currentDevice) return;
    setBusy(true);
    setError("");
    try {
      const mode = await getPushMode();
      if (mode === "local") {
        await triggerLocalTestNotification(currentDevice);
      } else {
        await api(`/devices/${currentDevice.id}/test-push`, { method: "POST" });
      }
      setNotice("settings.pushTestSent");
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function revokeSession(id: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/devices/sessions/${id}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function revokeOtherSessions() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api<{ revoked: number }>("/devices/sessions/revoke-others", { method: "POST" });
      const sessList = await api<DeviceSession[]>("/devices/sessions");
      setSessions(sessList);
      setNotice("settings.revokedOthers");
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function changePassword() {
    if (!currentPassword || !newPassword) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api<{ revoked: number }>("/auth/password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          revoke_other_sessions: true,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      const sessList = await api<DeviceSession[]>("/devices/sessions");
      setSessions(sessList);
      setNotice("settings.passwordChanged");
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={busy} onRefresh={() => void load()} />}
    >
      {error ? <Text style={styles.error}>{t(`error.${error}`)}</Text> : null}
      {notice ? <Text style={styles.notice}>{t(notice)}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("settings.account")}</Text>
        <Text style={styles.meta}>{user?.email}</Text>
        <Text style={styles.meta}>{serverUrl}</Text>
        <Pressable style={styles.dangerButton} onPress={() => void signOut()}>
          <Text style={styles.dangerText}>{t("signOut")}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("settings.language")}</Text>
        <View style={styles.rowChips}>
          {(["en", "zh-CN"] as Locale[]).map((code) => (
            <Pressable
              key={code}
              style={[styles.chip, locale === code && styles.chipActive]}
              onPress={() => setLocale(code)}
            >
              <Text style={[styles.chipText, locale === code && styles.chipTextActive]}>
                {code === "en" ? "English" : "简体中文"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("settings.pushTitle")}</Text>
        <Text style={styles.meta}>
          {currentDevice
            ? `${t("settings.pushRegistered")} · ${currentDevice.device_name} (${currentDevice.platform})`
            : t("settings.pushNotRegistered")}
        </Text>
        <Pressable style={styles.primaryButton} disabled={busy} onPress={() => void registerPush()}>
          <Text style={styles.primaryText}>{t("settings.pushRegister")}</Text>
        </Pressable>

        {currentDevice ? (
          <>
            <Text style={styles.subLabel}>{t("settings.pushPrivacy")}</Text>
            <View style={styles.rowChips}>
              {(["full", "sender_only", "hidden"] as PushPrivacyMode[]).map((mode) => (
                <Pressable
                  key={mode}
                  style={[styles.chip, currentDevice.privacy_mode === mode && styles.chipActive]}
                  onPress={() => void updateDevice({ privacy_mode: mode })}
                >
                  <Text
                    style={[
                      styles.chipText,
                      currentDevice.privacy_mode === mode && styles.chipTextActive,
                    ]}
                  >
                    {t(`settings.privacy.${mode}`)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.subLabel}>{t("settings.pushMinPriority")}</Text>
            <View style={styles.rowChips}>
              {(["urgent", "high", "normal", "low"] as Priority[]).map((prio) => (
                <Pressable
                  key={prio}
                  style={[styles.chip, currentDevice.min_priority === prio && styles.chipActive]}
                  onPress={() => void updateDevice({ min_priority: prio })}
                >
                  <Text
                    style={[
                      styles.chipText,
                      currentDevice.min_priority === prio && styles.chipTextActive,
                    ]}
                  >
                    {t(`priority.${prio}`)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable style={styles.secondaryButton} disabled={busy} onPress={() => void sendTestPush()}>
              <Text style={styles.secondaryText}>{t("settings.pushTest")}</Text>
            </Pressable>
          </>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("settings.passwordTitle")}</Text>
        <Text style={styles.subLabel}>{t("settings.currentPassword")}</Text>
        <TextInput
          style={styles.input}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
        <Text style={styles.subLabel}>{t("settings.newPassword")}</Text>
        <TextInput
          style={styles.input}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          value={newPassword}
          onChangeText={setNewPassword}
        />
        <Pressable
          style={[
            styles.primaryButton,
            (busy || !currentPassword || !newPassword) && styles.buttonDisabled,
          ]}
          disabled={busy || !currentPassword || !newPassword}
          onPress={() => void changePassword()}
        >
          <Text style={styles.primaryText}>{t("settings.changePassword")}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle}>{t("settings.sessionsTitle")}</Text>
          {sessions.some((s) => !s.is_current) ? (
            <Pressable
              style={styles.smallDangerOutline}
              disabled={busy}
              onPress={() => void revokeOtherSessions()}
            >
              <Text style={styles.dangerText}>{t("settings.revokeOthers")}</Text>
            </Pressable>
          ) : null}
        </View>
        {sessions.map((sess) => (
          <View style={styles.sessionRow} key={sess.id}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sessionTitle}>
                {sess.device_name} ({sess.platform})
                {sess.is_current ? ` · ${t("settings.currentSession")}` : ""}
              </Text>
              <Text style={styles.meta}>ID: {sess.id}</Text>
            </View>
            {!sess.is_current ? (
              <Pressable onPress={() => void revokeSession(sess.id)}>
                <Text style={styles.dangerText}>{t("settings.revoke")}</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.surface },
  content: { padding: 16, gap: 14 },
  card: {
    backgroundColor: theme.background,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 6,
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: "600", color: theme.foreground },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  subLabel: { fontSize: 12, color: theme.muted, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: theme.foreground,
    backgroundColor: theme.background,
  },
  buttonDisabled: { opacity: 0.5 },
  smallDangerOutline: {
    borderWidth: 1,
    borderColor: theme.danger,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  meta: { fontSize: 12, color: theme.muted },
  error: { color: theme.danger, backgroundColor: theme.dangerSoft, padding: 10, fontSize: 12 },
  notice: { color: theme.accent, backgroundColor: theme.accentSoft, padding: 10, fontSize: 12 },
  rowChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.line,
  },
  chipActive: { borderColor: theme.accent, backgroundColor: theme.accentSoft },
  chipText: { fontSize: 12, color: theme.muted },
  chipTextActive: { color: theme.accent, fontWeight: "600" },
  primaryButton: {
    backgroundColor: theme.accent,
    paddingVertical: 11,
    borderRadius: 4,
    alignItems: "center",
  },
  primaryText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  secondaryButton: {
    borderWidth: 1,
    borderColor: theme.line,
    paddingVertical: 10,
    borderRadius: 4,
    alignItems: "center",
    marginTop: 4,
  },
  secondaryText: { color: theme.accent, fontSize: 13, fontWeight: "500" },
  dangerButton: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: theme.danger,
    paddingVertical: 9,
    borderRadius: 4,
    alignItems: "center",
  },
  dangerText: { color: theme.danger, fontSize: 13, fontWeight: "500" },
  sessionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: theme.line,
  },
  sessionTitle: { fontSize: 13, fontWeight: "500", color: theme.foreground },
});
