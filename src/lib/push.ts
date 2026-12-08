import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { api } from "./api";
import {
  getNotifyCursor,
  getOrCreateLocalDeviceToken,
  getPushMode,
  getRegisteredDeviceId,
  setNotifyCursor,
  setPushMode,
  setRegisteredDeviceId,
} from "./storage";
import type { Message, MessageChanges, MobileDevice, Priority, PushPrivacyMode } from "./types";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const PRIORITY_RANK: Record<Priority, number> = {
  low: 1,
  normal: 2,
  high: 3,
  urgent: 4,
};

export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("priori-alerts", {
      name: "Priori Important Mail",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: "#002fa7",
    });
  }
}

export async function registerForPushNotifications(
  privacyMode: PushPrivacyMode = "full",
  minPriority: Priority = "high"
): Promise<MobileDevice | null> {
  if (Platform.OS === "web") {
    return null;
  }

  await ensureAndroidChannel();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") {
    return null;
  }

  let pushToken = "";
  let mode: "expo" | "local" = "expo";
  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    if (Device.isDevice) {
      const tokenResult = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined
      );
      pushToken = tokenResult.data || "";
    }
  } catch {
    // Standalone APK without Firebase google-services.json or GMS-free Android falls back to direct self-hosted notifications
    pushToken = "";
  }

  if (!pushToken) {
    mode = "local";
    pushToken = await getOrCreateLocalDeviceToken();
  }

  const device = await api<MobileDevice>("/devices/register", {
    method: "POST",
    body: JSON.stringify({
      device_name: Device.deviceName || Device.modelName || `Priori ${Platform.OS}`,
      platform: Platform.OS === "ios" ? "ios" : "android",
      push_provider: "expo",
      push_token: pushToken,
      enabled: true,
      privacy_mode: privacyMode,
      min_priority: minPriority,
    }),
  });
  await setRegisteredDeviceId(device.id);
  await setPushMode(mode);
  return device;
}

export async function triggerLocalTestNotification(device: MobileDevice): Promise<void> {
  await ensureAndroidChannel();
  let title = "[HIGH] Priori Push Test";
  let body = `Push notifications are active for ${device.device_name}.`;
  if (device.privacy_mode === "hidden") {
    title = "Priori";
    body = "New important mail notification (test)";
  } else if (device.privacy_mode === "sender_only") {
    title = "Priori System";
    body = "Priori Push Test";
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      data: { route: "/(tabs)" },
    },
    trigger: null,
  });
}

function formatMessageNotification(
  msg: Message,
  privacyMode: PushPrivacyMode
): { title: string; body: string } {
  if (privacyMode === "hidden") {
    return { title: "Priori", body: "You have a new important email." };
  }
  const sender = msg.sender_name || msg.sender_email || "Priori";
  const subject = msg.subject || "(No subject)";
  if (privacyMode === "sender_only") {
    return { title: sender, body: subject };
  }
  const prio = (msg.analysis?.priority || "normal").toUpperCase();
  const summary = msg.analysis?.summary || sender;
  return {
    title: `[${prio}] ${subject}`,
    body: `${sender} · ${summary}`.slice(0, 220),
  };
}

export async function pollDirectNotificationsOnce(): Promise<void> {
  const mode = await getPushMode();
  const deviceId = await getRegisteredDeviceId();
  if (mode !== "local" || !deviceId) return;

  try {
    const devices = await api<MobileDevice[]>("/devices");
    const device = devices.find((d) => d.id === deviceId);
    if (!device || !device.enabled) return;

    const since = await getNotifyCursor();
    if (!since) {
      const init = await api<MessageChanges>(
        `/messages/changes?since=${encodeURIComponent(new Date().toISOString())}&limit=1`
      );
      await setNotifyCursor(init.server_time);
      return;
    }

    const diff = await api<MessageChanges>(
      `/messages/changes?since=${encodeURIComponent(since)}&limit=20`
    );
    await setNotifyCursor(diff.server_time);

    const minRank = PRIORITY_RANK[device.min_priority] ?? 3;
    await ensureAndroidChannel();
    for (const msg of diff.items.slice(0, 3)) {
      if (msg.is_read) continue;
      const prio = (msg.analysis?.priority || "normal") as Priority;
      if ((PRIORITY_RANK[prio] ?? 2) < minRank) continue;
      const { title, body } = formatMessageNotification(msg, device.privacy_mode);
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: "default",
          data: { route: `/message/${msg.id}`, message_id: msg.id },
        },
        trigger: null,
      });
    }
  } catch {
    // Silent retry on next interval
  }
}

export function extractNotificationRoute(
  response: Notifications.NotificationResponse | null | undefined
): string | null {
  const data = response?.notification.request.content.data as
    | { route?: string; message_id?: number }
    | undefined;
  if (data?.route && typeof data.route === "string") return data.route;
  if (data?.message_id) return `/message/${data.message_id}`;
  return null;
}
