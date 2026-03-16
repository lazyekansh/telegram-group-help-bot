import {
  sendMessage,
  deleteMessage,
  banChatMember,
  kickChatMember,
  unbanChatMember,
  muteMember,
  unmuteMember,
  sendLog,
  parseDuration,
  getTargetFromMessage,
  formatName,
} from "../bot/telegram";
import {
  addWarn,
  getWarnCount,
  getWarns,
  clearWarns,
  removeLastWarn,
  addMute,
  removeMute,
  addBan,
  removeBan,
  addBannedWord,
  removeBannedWord,
  getBannedWords,
} from "../db/moderation";
import { getGroup, updateGroupSetting } from "../db/groups";
import { Context, canRunAdminCommand } from "../middleware/permissions";

function deny(chatId: string) {
  return sendMessage(chatId, "You do not have permission to run this command.");
}

function noTarget(chatId: string) {
  return sendMessage(chatId, "Reply to a message to target a user.");
}

export async function handleBan(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const target = getTargetFromMessage(ctx.message);
  if (!target) return noTarget(ctx.chatId);

  const reason = args.join(" ") || undefined;

  await addBan(target.id, ctx.chatId, ctx.userId, reason);
  await banChatMember(ctx.chatId, target.id);

  const text = `${target.name} has been banned.${reason ? "\nReason: " + reason : ""}`;
  await sendMessage(ctx.chatId, text);
  await sendLog(
    `[BAN] Group: ${ctx.chatId} | User: ${target.id} (${target.name}) | By: ${ctx.userId}${reason ? " | Reason: " + reason : ""}`
  );
}

export async function handleKick(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const target = getTargetFromMessage(ctx.message);
  if (!target) return noTarget(ctx.chatId);

  const reason = args.join(" ") || undefined;

  await kickChatMember(ctx.chatId, target.id);
  await unbanChatMember(ctx.chatId, target.id);

  const text = `${target.name} has been kicked.${reason ? "\nReason: " + reason : ""}`;
  await sendMessage(ctx.chatId, text);
  await sendLog(
    `[KICK] Group: ${ctx.chatId} | User: ${target.id} (${target.name}) | By: ${ctx.userId}${reason ? " | Reason: " + reason : ""}`
  );
}

export async function handleUnban(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const target = getTargetFromMessage(ctx.message);
  const userId = target?.id || args[0];
  if (!userId) return sendMessage(ctx.chatId, "Reply to a message or provide a user ID.");

  await removeBan(userId, ctx.chatId);
  await unbanChatMember(ctx.chatId, userId);

  await sendMessage(ctx.chatId, `User ${target?.name || userId} has been unbanned.`);
  await sendLog(`[UNBAN] Group: ${ctx.chatId} | User: ${userId} | By: ${ctx.userId}`);
}

export async function handleMute(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const target = getTargetFromMessage(ctx.message);
  if (!target) return noTarget(ctx.chatId);

  let durationMs: number | undefined;
  let reason: string | undefined;
  let durationLabel = "indefinitely";

  if (args[0]) {
    const parsed = parseDuration(args[0]);
    if (parsed) {
      durationMs = parsed;
      durationLabel = `for ${args[0]}`;
      reason = args.slice(1).join(" ") || undefined;
    } else {
      reason = args.join(" ") || undefined;
    }
  }

  const untilDate = durationMs ? Math.floor((Date.now() + durationMs) / 1000) : undefined;

  await addMute(target.id, ctx.chatId, ctx.userId, reason, durationMs);
  await muteMember(ctx.chatId, target.id, untilDate);

  const text = `${target.name} has been muted ${durationLabel}.${reason ? "\nReason: " + reason : ""}`;
  await sendMessage(ctx.chatId, text);
  await sendLog(
    `[MUTE] Group: ${ctx.chatId} | User: ${target.id} (${target.name}) | Duration: ${durationLabel} | By: ${ctx.userId}`
  );
}

export async function handleUnmute(ctx: Context) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const target = getTargetFromMessage(ctx.message);
  if (!target) return noTarget(ctx.chatId);

  await removeMute(target.id, ctx.chatId);
  await unmuteMember(ctx.chatId, target.id);

  await sendMessage(ctx.chatId, `${target.name} has been unmuted.`);
  await sendLog(`[UNMUTE] Group: ${ctx.chatId} | User: ${target.id} (${target.name}) | By: ${ctx.userId}`);
}

export async function handleWarn(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const target = getTargetFromMessage(ctx.message);
  if (!target) return noTarget(ctx.chatId);

  const reason = args.join(" ") || undefined;
  const group = await getGroup(ctx.chatId);
  const maxWarns = group?.maxWarns ?? 3;

  await addWarn(target.id, ctx.chatId, ctx.userId, reason);
  const count = await getWarnCount(target.id, ctx.chatId);

  await sendLog(
    `[WARN] Group: ${ctx.chatId} | User: ${target.id} (${target.name}) | Warn ${count}/${maxWarns} | By: ${ctx.userId}${reason ? " | Reason: " + reason : ""}`
  );

  if (count >= maxWarns) {
    await clearWarns(target.id, ctx.chatId);
    await addBan(target.id, ctx.chatId, ctx.userId, `Reached ${maxWarns} warnings`);
    await banChatMember(ctx.chatId, target.id);
    await sendMessage(
      ctx.chatId,
      `${target.name} has been banned after reaching ${maxWarns} warnings.`
    );
    await sendLog(`[AUTO-BAN] Group: ${ctx.chatId} | User: ${target.id} (${target.name}) | Reached max warns`);
  } else {
    const text = `${target.name} has been warned. (${count}/${maxWarns})${reason ? "\nReason: " + reason : ""}`;
    await sendMessage(ctx.chatId, text);
  }
}

export async function handleUnwarn(ctx: Context) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const target = getTargetFromMessage(ctx.message);
  if (!target) return noTarget(ctx.chatId);

  const removed = await removeLastWarn(target.id, ctx.chatId);
  if (!removed) return sendMessage(ctx.chatId, `${target.name} has no warnings.`);

  const count = await getWarnCount(target.id, ctx.chatId);
  const group = await getGroup(ctx.chatId);
  const maxWarns = group?.maxWarns ?? 3;

  await sendMessage(ctx.chatId, `Last warning removed from ${target.name}. (${count}/${maxWarns})`);
}

export async function handleWarns(ctx: Context) {
  const target = getTargetFromMessage(ctx.message);
  if (!target) return noTarget(ctx.chatId);

  const warns = await getWarns(target.id, ctx.chatId);
  const group = await getGroup(ctx.chatId);
  const maxWarns = group?.maxWarns ?? 3;

  if (!warns.length) return sendMessage(ctx.chatId, `${target.name} has no warnings.`);

  const lines = warns.map(
    (w, i) => `${i + 1}. ${w.reason || "No reason given"} (${w.createdAt.toDateString()})`
  );
  return sendMessage(
    ctx.chatId,
    `Warnings for ${target.name} (${warns.length}/${maxWarns}):\n\n${lines.join("\n")}`
  );
}

export async function handleResetWarns(ctx: Context) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const target = getTargetFromMessage(ctx.message);
  if (!target) return noTarget(ctx.chatId);

  await clearWarns(target.id, ctx.chatId);
  await sendMessage(ctx.chatId, `All warnings cleared for ${target.name}.`);
}

export async function handleDel(ctx: Context) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const replied = ctx.message.reply_to_message;
  if (!replied) return sendMessage(ctx.chatId, "Reply to a message to delete it.");

  await deleteMessage(ctx.chatId, replied.message_id);
  await deleteMessage(ctx.chatId, ctx.message.message_id).catch(() => {});

  await sendLog(`[DEL] Group: ${ctx.chatId} | Message: ${replied.message_id} | By: ${ctx.userId}`);
}

export async function handleAddWord(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);
  if (!args[0]) return sendMessage(ctx.chatId, "Usage: /addword <word>");

  await addBannedWord(ctx.chatId, args[0], ctx.userId);
  return sendMessage(ctx.chatId, `Word "${args[0].toLowerCase()}" added to banned words list.`);
}

export async function handleRemoveWord(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);
  if (!args[0]) return sendMessage(ctx.chatId, "Usage: /removeword <word>");

  await removeBannedWord(ctx.chatId, args[0]);
  return sendMessage(ctx.chatId, `Word "${args[0].toLowerCase()}" removed from banned words list.`);
}

export async function handleBannedWords(ctx: Context) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const words = await getBannedWords(ctx.chatId);
  if (!words.length) return sendMessage(ctx.chatId, "No banned words configured for this group.");
  return sendMessage(ctx.chatId, `Banned words:\n\n${words.join(", ")}`);
}

export async function handleSetWelcome(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const msg = args.join(" ");
  if (!msg) return sendMessage(ctx.chatId, "Usage: /setwelcome <message>\nUse {name} for the user's name.");

  await updateGroupSetting(ctx.chatId, { welcomeMessage: msg, welcomeEnabled: true });
  return sendMessage(ctx.chatId, "Welcome message updated.\n\nPreview:\n\n" + msg.replace("{name}", "NewMember"));
}

export async function handleToggleWelcome(ctx: Context) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const group = await getGroup(ctx.chatId);
  const newVal = !group?.welcomeEnabled;
  await updateGroupSetting(ctx.chatId, { welcomeEnabled: newVal });
  return sendMessage(ctx.chatId, `Welcome messages are now ${newVal ? "enabled" : "disabled"}.`);
}

export async function handleToggleLinks(ctx: Context) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const group = await getGroup(ctx.chatId);
  const newVal = !group?.antiLinksEnabled;
  await updateGroupSetting(ctx.chatId, { antiLinksEnabled: newVal });
  return sendMessage(ctx.chatId, `Anti-links is now ${newVal ? "enabled" : "disabled"}.`);
}

export async function handleSetMaxWarns(ctx: Context, args: string[]) {
  if (!canRunAdminCommand(ctx.role)) return deny(ctx.chatId);

  const n = parseInt(args[0]);
  if (!n || n < 1 || n > 20) return sendMessage(ctx.chatId, "Provide a number between 1 and 20.");

  await updateGroupSetting(ctx.chatId, { maxWarns: n });
  return sendMessage(ctx.chatId, `Max warnings before auto-ban set to ${n}.`);
}
