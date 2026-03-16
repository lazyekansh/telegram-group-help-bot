const BASE = `https://api.telegram.org/bot${process.env.BOT_TOKEN}`;

async function call(method: string, body: object): Promise<any> {
  const res = await fetch(`${BASE}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) {
    console.error(`[TG:${method}] error:`, JSON.stringify(data));
  }
  return data;
}

export function sendMessage(chatId: string | number, text: string, extra: Record<string, any> = {}) {
  return call("sendMessage", { chat_id: chatId, text, ...extra });
}

export function deleteMessage(chatId: string | number, messageId: number) {
  return call("deleteMessage", { chat_id: chatId, message_id: messageId });
}

export function sendTyping(chatId: string | number) {
  return call("sendChatAction", { chat_id: chatId, action: "typing" });
}

export function kickChatMember(chatId: string | number, userId: string | number) {
  return call("banChatMember", { chat_id: chatId, user_id: userId, revoke_messages: false });
}

export function banChatMember(chatId: string | number, userId: string | number) {
  return call("banChatMember", { chat_id: chatId, user_id: userId });
}

export function unbanChatMember(chatId: string | number, userId: string | number) {
  return call("unbanChatMember", { chat_id: chatId, user_id: userId, only_if_banned: true });
}

export function restrictChatMember(
  chatId: string | number,
  userId: string | number,
  permissions: Record<string, boolean>,
  untilDate?: number
) {
  return call("restrictChatMember", {
    chat_id: chatId,
    user_id: userId,
    permissions,
    ...(untilDate ? { until_date: untilDate } : {}),
  });
}

export function muteMember(chatId: string | number, userId: string | number, untilDate?: number) {
  return restrictChatMember(
    chatId,
    userId,
    {
      can_send_messages: false,
      can_send_audios: false,
      can_send_documents: false,
      can_send_photos: false,
      can_send_videos: false,
      can_send_video_notes: false,
      can_send_voice_notes: false,
      can_send_polls: false,
      can_send_other_messages: false,
      can_add_web_page_previews: false,
    },
    untilDate
  );
}

export function unmuteMember(chatId: string | number, userId: string | number) {
  return restrictChatMember(chatId, userId, {
    can_send_messages: true,
    can_send_audios: true,
    can_send_documents: true,
    can_send_photos: true,
    can_send_videos: true,
    can_send_video_notes: true,
    can_send_voice_notes: true,
    can_send_polls: true,
    can_send_other_messages: true,
    can_add_web_page_previews: true,
  });
}

export async function getChatAdministrators(chatId: string | number): Promise<any[]> {
  const data = await call("getChatAdministrators", { chat_id: chatId });
  return data.ok ? data.result : [];
}

export async function isUserGroupAdmin(
  chatId: string | number,
  userId: string | number
): Promise<boolean> {
  try {
    const admins = await getChatAdministrators(chatId);
    return admins.some(
      (a) =>
        String(a.user?.id) === String(userId) &&
        (a.status === "creator" || a.status === "administrator")
    );
  } catch {
    return false;
  }
}

export function isAnonymousAdmin(message: any): boolean {
  return (
    message?.sender_chat?.type === "supergroup" ||
    message?.from?.username === "GroupAnonymousBot" ||
    message?.from?.is_anonymous === true
  );
}

export function isAnonymousGroupAdmin(message: any, chatId: string): boolean {
  return isAnonymousAdmin(message) && String(message?.sender_chat?.id) === chatId;
}

export async function setWebhook(url: string, secret: string) {
  return call("setWebhook", {
    url,
    secret_token: secret,
    allowed_updates: ["message", "my_chat_member"],
    drop_pending_updates: true,
  });
}

export async function sendLog(text: string) {
  const logChannel = process.env.LOG_CHANNEL_ID;
  if (!logChannel) return;
  try {
    await sendMessage(logChannel, text);
  } catch {}
}

export function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)(m|h|d)$/i);
  if (!match) return null;
  const value = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  if (unit === "m") return value * 60 * 1000;
  if (unit === "h") return value * 60 * 60 * 1000;
  if (unit === "d") return value * 24 * 60 * 60 * 1000;
  return null;
}

export function getTargetFromMessage(message: any): { id: string; name: string } | null {
  if (message.reply_to_message?.from) {
    const u = message.reply_to_message.from;
    return {
      id: String(u.id),
      name: u.first_name || u.username || String(u.id),
    };
  }
  return null;
}

export function formatName(user: any): string {
  if (!user) return "Unknown";
  return user.firstName || user.first_name || user.username || String(user.id);
}
