import { sendMessage, sendLog } from "../bot/telegram";
import { banGroup, unbanGroup, getActiveGroups, getStats } from "../db/groups";
import { addGlobalAdmin, removeGlobalAdmin, listGlobalAdmins } from "../db/users";
import { prisma } from "../db/client";
import { Context, canRunOwnerCommand, canRunGlobalAdminCommand } from "../middleware/permissions";

function deny(chatId: string) {
  return sendMessage(chatId, "You do not have permission to run this command.");
}

export async function handleBanGroup(ctx: Context, args: string[]) {
  if (!canRunOwnerCommand(ctx.role)) return deny(ctx.chatId);
  if (!args[0]) return sendMessage(ctx.chatId, "Usage: /bangroup <groupId> [reason]");

  const reason = args.slice(1).join(" ") || undefined;
  await banGroup(args[0], ctx.userId, reason);
  await sendLog(`[GROUP-BAN] Group: ${args[0]} | By: ${ctx.userId}${reason ? " | Reason: " + reason : ""}`);
  return sendMessage(ctx.chatId, `Group ${args[0]} has been banned.${reason ? " Reason: " + reason : ""}`);
}

export async function handleUnbanGroup(ctx: Context, args: string[]) {
  if (!canRunOwnerCommand(ctx.role)) return deny(ctx.chatId);
  if (!args[0]) return sendMessage(ctx.chatId, "Usage: /unbangroup <groupId>");

  await unbanGroup(args[0]);
  return sendMessage(ctx.chatId, `Group ${args[0]} has been unbanned.`);
}

export async function handleBroadcast(ctx: Context, args: string[]) {
  if (!canRunOwnerCommand(ctx.role)) return deny(ctx.chatId);
  if (!args.length) return sendMessage(ctx.chatId, "Usage: /broadcast <message>");

  const text = args.join(" ");
  const groups = await getActiveGroups();
  let sent = 0;

  for (const group of groups) {
    try {
      await sendMessage(group.id, text);
      sent++;
    } catch {}
  }

  await prisma.broadcastLog.create({ data: { message: text, sentBy: ctx.userId, groupsSent: sent } });
  return sendMessage(ctx.chatId, `Broadcast sent to ${sent} groups.`);
}

export async function handleStats(ctx: Context) {
  if (!canRunGlobalAdminCommand(ctx.role)) return deny(ctx.chatId);

  const s = await getStats();
  const lines = [
    "Bot Statistics",
    "",
    `Total groups  : ${s.totalGroups}`,
    `Active groups : ${s.activeGroups}`,
    `Banned groups : ${s.bannedGroups}`,
    `Total users   : ${s.totalUsers}`,
    `Commands run  : ${s.totalCommands}`,
    `Total warns   : ${s.totalWarns}`,
  ];
  return sendMessage(ctx.chatId, lines.join("\n"));
}

export async function handleAddAdmin(ctx: Context, args: string[]) {
  if (!canRunOwnerCommand(ctx.role)) return deny(ctx.chatId);
  if (!args[0]) return sendMessage(ctx.chatId, "Usage: /addadmin <userId>");
  await addGlobalAdmin(args[0], ctx.userId);
  return sendMessage(ctx.chatId, `User ${args[0]} has been added as a global admin.`);
}

export async function handleRemoveAdmin(ctx: Context, args: string[]) {
  if (!canRunOwnerCommand(ctx.role)) return deny(ctx.chatId);
  if (!args[0]) return sendMessage(ctx.chatId, "Usage: /removeadmin <userId>");
  await removeGlobalAdmin(args[0]);
  return sendMessage(ctx.chatId, `User ${args[0]} has been removed from global admins.`);
}

export async function handleListAdmins(ctx: Context) {
  if (!canRunOwnerCommand(ctx.role)) return deny(ctx.chatId);
  const admins = await listGlobalAdmins();
  if (!admins.length) return sendMessage(ctx.chatId, "No global admins configured.");
  const lines = admins.map(
    (a) => `- ${a.user.firstName}${a.user.username ? " (@" + a.user.username + ")" : ""} [${a.userId}]`
  );
  return sendMessage(ctx.chatId, "Global Admins:\n\n" + lines.join("\n"));
}
