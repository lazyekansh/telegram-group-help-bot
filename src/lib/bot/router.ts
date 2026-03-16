import { resolveContext } from "../middleware/permissions";
import { upsertGroup, isGroupBanned, deactivateGroup, getGroup } from "../db/groups";
import { upsertUser } from "../db/users";
import { logCommand, checkRateLimit } from "../db/logs";
import { getBannedWords, containsBannedWord } from "../db/moderation";
import {
  sendMessage,
  deleteMessage,
  sendLog,
  muteMember,
  banChatMember,
  isUserGroupAdmin,
} from "../bot/telegram";
import { handleStart, handleHelp, handleInfo, handleRules } from "../handlers/general";
import {
  handleBan, handleKick, handleUnban,
  handleMute, handleUnmute,
  handleWarn, handleUnwarn, handleWarns, handleResetWarns,
  handleDel,
  handleAddWord, handleRemoveWord, handleBannedWords,
  handleSetWelcome, handleToggleWelcome, handleToggleLinks, handleSetMaxWarns,
} from "../handlers/moderation";
import {
  handleBanGroup, handleUnbanGroup, handleBroadcast,
  handleStats, handleAddAdmin, handleRemoveAdmin, handleListAdmins,
} from "../handlers/owner";

const URL_REGEX = /https?:\/\/|t\.me\/|bit\.ly\/|tinyurl\.com\//i;

export async function handleUpdate(update: any) {
  try {
    if (update.my_chat_member) {
      await handleChatMemberUpdate(update.my_chat_member);
      return;
    }

    const message = update.message;
    if (!message) return;

    const chat = message.chat;
    if (!chat) return;

    const isGroup = chat.type === "group" || chat.type === "supergroup";

    if (!isGroup) {
      await handleDirectMessage(message);
      return;
    }

    const chatId = String(chat.id);

    const banned = await isGroupBanned(chatId);
    if (banned) {
      if (message.text?.startsWith("/")) {
        await sendMessage(chatId, "This group has been banned from using this bot.");
      }
      return;
    }

    await upsertGroup(chat);
    if (message.from && !message.from.is_bot) {
      await upsertUser(message.from);
    }

    if (message.new_chat_members?.length) {
      await handleNewMembers(message, chatId);
      return;
    }

    if (message.text) {
      const stopped = await runAutoMod(message, chatId);
      if (stopped) return;
    }

    if (!message.text?.startsWith("/")) return;

    const ctx = await resolveContext(message);
    if (!ctx) return;

    const [rawCmd, ...args] = message.text.trim().split(/\s+/);
    const command = rawCmd.split("@")[0].toLowerCase().slice(1);

    const allowed = await checkRateLimit(`${ctx.userId}:${chatId}`, 10, 60);
    if (!allowed) {
      await sendMessage(chatId, "You are sending commands too fast. Please wait.");
      return;
    }

    let success = true;
    let errorMsg: string | undefined;

    try {
      await routeCommand(command, ctx, args);
    } catch (err: any) {
      success = false;
      errorMsg = err?.message;
      console.error(`[CMD:${command}]`, err);
      await sendMessage(chatId, "An error occurred while processing that command.");
    }

    await logCommand(command, ctx.userId, chatId, success, errorMsg);
  } catch (err) {
    console.error("[handleUpdate]", err);
  }
}

async function routeCommand(command: string, ctx: any, args: string[]) {
  switch (command) {
    case "start":        return handleStart(ctx);
    case "help":         return handleHelp(ctx);
    case "info":         return handleInfo(ctx);
    case "rules":        return handleRules(ctx);
    case "ban":          return handleBan(ctx, args);
    case "kick":         return handleKick(ctx, args);
    case "unban":        return handleUnban(ctx, args);
    case "mute":         return handleMute(ctx, args);
    case "unmute":       return handleUnmute(ctx);
    case "warn":         return handleWarn(ctx, args);
    case "unwarn":       return handleUnwarn(ctx);
    case "warns":        return handleWarns(ctx);
    case "resetwarns":   return handleResetWarns(ctx);
    case "del":          return handleDel(ctx);
    case "addword":      return handleAddWord(ctx, args);
    case "removeword":   return handleRemoveWord(ctx, args);
    case "bannedwords":  return handleBannedWords(ctx);
    case "setwelcome":   return handleSetWelcome(ctx, args);
    case "togglewelcome": return handleToggleWelcome(ctx);
    case "togglelinks":  return handleToggleLinks(ctx);
    case "setmaxwarns":  return handleSetMaxWarns(ctx, args);
    case "bangroup":     return handleBanGroup(ctx, args);
    case "unbangroup":   return handleUnbanGroup(ctx, args);
    case "broadcast":    return handleBroadcast(ctx, args);
    case "stats":        return handleStats(ctx);
    case "addadmin":     return handleAddAdmin(ctx, args);
    case "removeadmin":  return handleRemoveAdmin(ctx, args);
    case "listadmins":   return handleListAdmins(ctx);
    default:             return;
  }
}

async function handleNewMembers(message: any, chatId: string) {
  const group = await getGroup(chatId);
  if (!group?.welcomeEnabled) return;

  for (const member of message.new_chat_members) {
    if (member.is_bot) continue;

    const name = member.first_name || member.username || "Member";
    const template =
      group.welcomeMessage ||
      `Welcome to the group, {name}. Please read the rules using /rules.`;
    const text = template.replace(/\{name\}/gi, name);

    await sendMessage(chatId, text);
  }
}

async function runAutoMod(message: any, chatId: string): Promise<boolean> {
  const text = message.text || "";
  const userId = message.from?.id ? String(message.from.id) : null;
  if (!userId) return false;

  const isAdmin = await isUserGroupAdmin(chatId, userId);
  if (isAdmin) return false;

  const group = await getGroup(chatId);
  if (!group) return false;

  if (group.antiLinksEnabled && URL_REGEX.test(text)) {
    await deleteMessage(chatId, message.message_id);
    await sendMessage(chatId, `${message.from.first_name || "User"}: links are not allowed in this group.`);
    await sendLog(`[AUTO-MOD:LINK] Group: ${chatId} | User: ${userId} | Message deleted`);
    return true;
  }

  const bannedWords = await getBannedWords(chatId);
  if (bannedWords.length) {
    const matched = containsBannedWord(text, bannedWords);
    if (matched) {
      await deleteMessage(chatId, message.message_id);
      await sendMessage(
        chatId,
        `${message.from.first_name || "User"}: that message contained a banned word and was removed.`
      );
      await sendLog(`[AUTO-MOD:WORD] Group: ${chatId} | User: ${userId} | Word: ${matched}`);
      return true;
    }
  }

  return false;
}

async function handleChatMemberUpdate(event: any) {
  const chat = event.chat;
  const newStatus = event.new_chat_member?.status;
  const chatId = String(chat.id);

  if (newStatus === "member" || newStatus === "administrator") {
    await upsertGroup(chat);
    try {
      await sendMessage(
        chatId,
        `This bot is now active in this group.\n\nUse /help to see available commands.`
      );
    } catch {}
  }

  if (newStatus === "left" || newStatus === "kicked") {
    await deactivateGroup(chatId);
  }
}

async function handleDirectMessage(message: any) {
  const chatId = String(message.chat.id);
  const from = message.from;
  if (!from) return;

  await upsertUser(from);

  const ctx = await resolveContext(message);
  if (!ctx) return;

  if (!message.text?.startsWith("/")) return;

  const [rawCmd, ...args] = message.text.trim().split(/\s+/);
  const command = rawCmd.split("@")[0].toLowerCase().slice(1);

  switch (command) {
    case "start":       return handleStart(ctx);
    case "help":        return handleHelp(ctx);
    case "stats":       return handleStats(ctx);
    case "bangroup":    return handleBanGroup(ctx, args);
    case "unbangroup":  return handleUnbanGroup(ctx, args);
    case "broadcast":   return handleBroadcast(ctx, args);
    case "addadmin":    return handleAddAdmin(ctx, args);
    case "removeadmin": return handleRemoveAdmin(ctx, args);
    case "listadmins":  return handleListAdmins(ctx);
    default:            return sendMessage(chatId, "Use /help for the full command list.");
  }
}
