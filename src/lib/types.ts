export type User = { id: number; email: string };

export type AuthResponse = {
  user: User | null;
  access_token: string | null;
  token_type: "bearer";
  requires_2fa?: boolean;
  mfa_token?: string | null;
};

export type Mailbox = {
  id: number;
  name: string;
  email: string;
  sync_status: string;
  sync_error: string | null;
  last_synced_at: string | null;
};

export type Attachment = {
  id: number;
  filename: string;
  content_type: string;
  size: number;
};

export type Category = "action" | "fyi" | "newsletter" | "notification" | "social" | "spam";
export type Priority = "urgent" | "high" | "normal" | "low";
export type ActionState = "none" | "needs_reply" | "waiting_reply" | "done";
export type PushPrivacyMode = "full" | "sender_only" | "hidden";

export type MessageAnalysis = {
  id: number;
  message_id: number;
  status: string;
  category: Category | null;
  priority: Priority | null;
  confidence: number | null;
  reason: string;
  summary: string;
  action_state: ActionState;
  due_at: string | null;
  model_name: string | null;
  prompt_version: string | null;
  source: string;
  error_code: string | null;
};

export type Message = {
  id: number;
  mailbox_id: number;
  folder_id: number;
  subject: string;
  sender_name: string;
  sender_email: string;
  recipients: string[];
  cc: string[];
  reply_to: string[];
  received_at: string;
  is_read: boolean;
  is_starred: boolean;
  attachments: Attachment[];
  analysis: MessageAnalysis | null;
};

export type MessageDetail = Message & {
  body: string;
  body_html: string | null;
  body_available: boolean;
};

export type MessagePage = {
  items: Message[];
  total: number;
  page: number;
  limit: number;
};

export type MessageCounts = {
  inbox: number;
  unread: number;
  starred: number;
  pending: number;
};

export type MessageChanges = {
  server_time: string;
  items: Message[];
  counts: MessageCounts;
};

export type Draft = {
  id: number;
  mailbox_id: number;
  reply_message_id: number | null;
  recipients: string[];
  cc: string[];
  subject: string;
  body: string;
  status: string;
  send_error: string | null;
};

export type MobileDevice = {
  id: number;
  device_name: string;
  platform: "ios" | "android";
  push_provider: "expo" | "fcm" | "apns";
  enabled: boolean;
  privacy_mode: PushPrivacyMode;
  min_priority: Priority;
  last_seen_at: string;
  created_at: string;
};

export type DeviceSession = {
  id: string;
  device_name: string;
  platform: string;
  created_at: string | null;
  last_seen_at: string | null;
  expires_at: string;
  is_current: boolean;
};

export type MessageTranslation = {
  message_id: number;
  target_language: string;
  subject: string;
  body: string;
  model_name: string | null;
  truncated: boolean;
};
