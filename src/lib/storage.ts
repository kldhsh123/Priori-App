import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "priori.access_token";
const SERVER_KEY = "priori.server_url";
const LOCALE_KEY = "priori.locale";
const CURSOR_KEY = "priori.sync_cursor";
const DEVICE_ID_KEY = "priori.device_id";
const PUSH_MODE_KEY = "priori.push_mode";
const LOCAL_DEVICE_TOKEN_KEY = "priori.local_device_token";
const NOTIFY_CURSOR_KEY = "priori.notify_cursor";

export async function getAccessToken(): Promise<string | null> {
  if (Platform.OS === "web") return AsyncStorage.getItem(TOKEN_KEY);
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setAccessToken(token: string | null): Promise<void> {
  if (Platform.OS === "web") {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
    return;
  }
  if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
  else await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function getServerUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(SERVER_KEY);
  return saved || "http://localhost:3000";
}

export async function setServerUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(SERVER_KEY, url.trim().replace(/\/+$/, ""));
}

export async function getStoredLocale(): Promise<string | null> {
  return AsyncStorage.getItem(LOCALE_KEY);
}

export async function setStoredLocale(locale: string): Promise<void> {
  await AsyncStorage.setItem(LOCALE_KEY, locale);
}

export async function getSyncCursor(): Promise<string | null> {
  return AsyncStorage.getItem(CURSOR_KEY);
}

export async function setSyncCursor(cursor: string | null): Promise<void> {
  if (cursor) await AsyncStorage.setItem(CURSOR_KEY, cursor);
  else await AsyncStorage.removeItem(CURSOR_KEY);
}

export async function getRegisteredDeviceId(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(DEVICE_ID_KEY);
  return raw ? Number(raw) : null;
}

export async function setRegisteredDeviceId(id: number | null): Promise<void> {
  if (id !== null) await AsyncStorage.setItem(DEVICE_ID_KEY, String(id));
  else await AsyncStorage.removeItem(DEVICE_ID_KEY);
}

export async function getPushMode(): Promise<"expo" | "local" | null> {
  const raw = await AsyncStorage.getItem(PUSH_MODE_KEY);
  return raw === "expo" || raw === "local" ? raw : null;
}

export async function setPushMode(mode: "expo" | "local" | null): Promise<void> {
  if (mode) await AsyncStorage.setItem(PUSH_MODE_KEY, mode);
  else await AsyncStorage.removeItem(PUSH_MODE_KEY);
}

export async function getOrCreateLocalDeviceToken(): Promise<string> {
  const existing = await AsyncStorage.getItem(LOCAL_DEVICE_TOKEN_KEY);
  if (existing) return existing;
  const rand = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const generated = `local://${Platform.OS}-${rand}`;
  await AsyncStorage.setItem(LOCAL_DEVICE_TOKEN_KEY, generated);
  return generated;
}

export async function getNotifyCursor(): Promise<string | null> {
  return AsyncStorage.getItem(NOTIFY_CURSOR_KEY);
}

export async function setNotifyCursor(cursor: string | null): Promise<void> {
  if (cursor) await AsyncStorage.setItem(NOTIFY_CURSOR_KEY, cursor);
  else await AsyncStorage.removeItem(NOTIFY_CURSOR_KEY);
}
