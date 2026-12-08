import React, { useEffect } from "react";
import { ActivityIndicator, AppState, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import { I18nProvider } from "@/i18n/provider";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { extractNotificationRoute, pollDirectNotificationsOnce } from "@/lib/push";
import { theme } from "@/theme";

function RootNavigator() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inLogin = segments[0] === "login";
    if (!user && !inLogin) {
      router.replace("/login");
    } else if (user && inLogin) {
      router.replace("/(tabs)");
    }
  }, [user, loading, segments, router]);

  useEffect(() => {
    if (!user) return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = extractNotificationRoute(response);
      if (route) router.push(route as never);
    });
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      const route = extractNotificationRoute(response);
      if (route) router.push(route as never);
    });
    void pollDirectNotificationsOnce();
    const timer = setInterval(() => {
      void pollDirectNotificationsOnce();
    }, 45000);
    const appSub = AppState.addEventListener("change", (state) => {
      if (state === "active") void pollDirectNotificationsOnce();
    });
    return () => {
      sub.remove();
      clearInterval(timer);
      appSub.remove();
    };
  }, [user, router]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.background }}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.foreground,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="message/[id]" options={{ title: "" }} />
      <Stack.Screen name="compose" options={{ presentation: "modal", title: "" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <I18nProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </AuthProvider>
    </I18nProvider>
  );
}
