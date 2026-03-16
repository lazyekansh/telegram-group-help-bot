import { isOwner, isGlobalAdmin } from "../db/users";
import { isUserGroupAdmin, isAnonymousAdmin, isAnonymousGroupAdmin } from "../bot/telegram";

export type Role = "owner" | "globalAdmin" | "groupAdmin" | "user";

export interface Context {
  userId: string;
  chatId: string;
  role: Role;
  isAnon: boolean;
  message: any;
}

export async function resolveContext(message: any): Promise<Context | null> {
  const chat = message.chat;
  if (!chat) return null;

  const chatId = String(chat.id);
  const isAnon = isAnonymousAdmin(message);

  if (isAnon) {
    const anonIsAdmin = isAnonymousGroupAdmin(message, chatId);
    return {
      userId: "anonymous",
      chatId,
      role: anonIsAdmin ? "groupAdmin" : "user",
      isAnon: true,
      message,
    };
  }

  const from = message.from;
  if (!from) return null;

  const userId = String(from.id);
  let role: Role = "user";

  if (isOwner(userId)) {
    role = "owner";
  } else if (await isGlobalAdmin(userId)) {
    role = "globalAdmin";
  } else if (await isUserGroupAdmin(chatId, userId)) {
    role = "groupAdmin";
  }

  return { userId, chatId, role, isAnon: false, message };
}

export function canRunAdminCommand(role: Role): boolean {
  return role === "owner" || role === "globalAdmin" || role === "groupAdmin";
}

export function canRunGlobalAdminCommand(role: Role): boolean {
  return role === "owner" || role === "globalAdmin";
}

export function canRunOwnerCommand(role: Role): boolean {
  return role === "owner";
}
