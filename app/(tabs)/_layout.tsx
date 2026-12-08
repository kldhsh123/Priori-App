import React from "react";
import { Tabs } from "expo-router";
import { InboxIcon, PendingIcon, SettingsIcon } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { theme } from "@/theme";

export default function TabsLayout() {
  const { t } = useI18n();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.muted,
        tabBarStyle: {
          backgroundColor: theme.background,
          borderTopColor: theme.line,
          height: 60,
          paddingBottom: 6,
          paddingTop: 4,
        },
        headerStyle: { backgroundColor: theme.background },
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: "600", color: theme.foreground },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.inbox"),
          tabBarIcon: ({ color, size }) => <InboxIcon size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="pending"
        options={{
          title: t("tabs.pending"),
          tabBarIcon: ({ color, size }) => <PendingIcon size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t("tabs.settings"),
          tabBarIcon: ({ color, size }) => <SettingsIcon size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
