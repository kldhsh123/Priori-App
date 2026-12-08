import { Platform } from "react-native";
import * as Device from "expo-device";
import { getAccessToken, getServerUrl } from "./storage";

export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number
  ) {
    super(code);
  }
}

export function deviceHeaders(): Record<string, string> {
  const name = Device.deviceName || Device.modelName || `Priori ${Platform.OS}`;
  return {
    "X-Priori-Request": "1",
    "X-Priori-Device-Name": name,
    "X-Priori-Platform": Platform.OS,
  };
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
  overrideBaseUrl?: string
): Promise<T> {
  const baseUrl = (overrideBaseUrl || (await getServerUrl())).replace(/\/+$/, "");
  const token = await getAccessToken();
  const headers: Record<string, string> = {
    ...deviceHeaders(),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/v1${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError("network_error", 0);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(typeof body.detail === "string" ? body.detail : "unknown", response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function errorCode(err: unknown): string {
  return err instanceof ApiError ? err.code : "unknown";
}
