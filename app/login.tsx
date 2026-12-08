import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useI18n } from "@/i18n/provider";
import { errorCode } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { theme } from "@/theme";

export default function LoginScreen() {
  const { t } = useI18n();
  const { signIn, verify2fa, serverUrl } = useAuth();
  const [url, setUrl] = useState(serverUrl);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!url.trim() || !email.trim() || !password) return;
    setBusy(true);
    setError("");
    try {
      const outcome = await signIn(url, email, password);
      if (outcome.requires2fa) {
        setMfaToken(outcome.mfaToken);
        setMfaCode("");
      }
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  async function submit2fa() {
    if (!mfaToken || !mfaCode.trim()) return;
    setBusy(true);
    setError("");
    try {
      await verify2fa(url, mfaToken, mfaCode);
    } catch (err) {
      const code = errorCode(err);
      setError(code);
      if (code === "mfa_session_expired") {
        setMfaToken(null);
        setMfaCode("");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.wordmark}>
          Priori<Text style={{ color: theme.accent }}>.</Text>
        </Text>
        <Text style={styles.title}>{t(mfaToken ? "login.2faTitle" : "login.title")}</Text>
        <Text style={styles.subtitle}>
          {t(mfaToken ? "login.2faSubtitle" : "login.subtitle")}
        </Text>

        {error ? <Text style={styles.error}>{t(`error.${error}`)}</Text> : null}

        {mfaToken ? (
          <>
            <Text style={styles.label}>{t("login.2faCode")}</Text>
            <TextInput
              style={styles.input}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="123456 / XXXX-XXXX-XXXX"
              placeholderTextColor={theme.muted}
              value={mfaCode}
              onChangeText={setMfaCode}
            />

            <Pressable
              style={[styles.button, (busy || !mfaCode.trim()) && styles.buttonDisabled]}
              disabled={busy || !mfaCode.trim()}
              onPress={() => void submit2fa()}
            >
              <Text style={styles.buttonText}>{busy ? t("loading") : t("login.2faSubmit")}</Text>
            </Pressable>

            <Pressable
              style={styles.backBtn}
              disabled={busy}
              onPress={() => {
                setMfaToken(null);
                setMfaCode("");
                setError("");
              }}
            >
              <Text style={styles.backBtnText}>{t("login.backToPassword")}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.label}>{t("login.serverUrl")}</Text>
            <TextInput
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="http://192.168.1.10:3000"
              value={url}
              onChangeText={setUrl}
            />

            <Text style={styles.label}>{t("login.email")}</Text>
            <TextInput
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={styles.label}>{t("login.password")}</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <Pressable
              style={[styles.button, busy && styles.buttonDisabled]}
              disabled={busy}
              onPress={() => void submit()}
            >
              <Text style={styles.buttonText}>{busy ? t("loading") : t("login.submit")}</Text>
            </Pressable>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.surface,
    justifyContent: "center",
    padding: 24,
  },
  card: {
    backgroundColor: theme.background,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 6,
    padding: 24,
    maxWidth: 460,
    width: "100%",
    alignSelf: "center",
  },
  wordmark: { fontSize: 28, fontWeight: "700", letterSpacing: -1, color: theme.foreground },
  title: { fontSize: 20, fontWeight: "600", marginTop: 14, color: theme.foreground },
  subtitle: { fontSize: 13, color: theme.muted, marginTop: 6, marginBottom: 20 },
  label: { fontSize: 12, color: theme.muted, marginBottom: 6, marginTop: 12 },
  input: {
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.foreground,
    backgroundColor: theme.background,
  },
  error: {
    color: theme.danger,
    backgroundColor: theme.dangerSoft,
    borderLeftWidth: 3,
    borderLeftColor: theme.danger,
    padding: 10,
    fontSize: 12,
    marginBottom: 8,
  },
  button: {
    marginTop: 22,
    backgroundColor: theme.accent,
    borderRadius: 4,
    paddingVertical: 13,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  backBtn: { marginTop: 14, alignItems: "center", paddingVertical: 6 },
  backBtnText: { color: theme.accent, fontSize: 13 },
});
