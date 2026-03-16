import { prisma } from "./client";

export async function upsertGroup(chat: any) {
  return prisma.group.upsert({
    where: { id: String(chat.id) },
    update: {
      title: chat.title || "Unknown Group",
      username: chat.username || null,
      isActive: true,
      updatedAt: new Date(),
    },
    create: {
      id: String(chat.id),
      title: chat.title || "Unknown Group",
      username: chat.username || null,
    },
  });
}

export async function getGroup(chatId: string) {
  return prisma.group.findUnique({ where: { id: chatId } });
}

export async function deactivateGroup(chatId: string) {
  return prisma.group.updateMany({
    where: { id: chatId },
    data: { isActive: false },
  });
}

export async function banGroup(chatId: string, bannedBy: string, reason?: string) {
  return prisma.group.upsert({
    where: { id: chatId },
    update: { isBanned: true, bannedAt: new Date(), bannedBy, banReason: reason || null },
    create: {
      id: chatId,
      title: "Unknown",
      isBanned: true,
      bannedAt: new Date(),
      bannedBy,
      banReason: reason || null,
    },
  });
}

export async function unbanGroup(chatId: string) {
  return prisma.group.update({
    where: { id: chatId },
    data: { isBanned: false, bannedAt: null, bannedBy: null, banReason: null },
  });
}

export async function isGroupBanned(chatId: string): Promise<boolean> {
  const g = await prisma.group.findUnique({ where: { id: chatId }, select: { isBanned: true } });
  return g?.isBanned ?? false;
}

export async function getActiveGroups() {
  return prisma.group.findMany({ where: { isActive: true, isBanned: false } });
}

export async function updateGroupSetting(
  chatId: string,
  data: Partial<{
    welcomeEnabled: boolean;
    welcomeMessage: string | null;
    antiLinksEnabled: boolean;
    maxWarns: number;
  }>
) {
  return prisma.group.update({ where: { id: chatId }, data });
}

export async function getStats() {
  const [totalGroups, activeGroups, bannedGroups, totalUsers, totalCommands, totalWarns] =
    await Promise.all([
      prisma.group.count(),
      prisma.group.count({ where: { isActive: true, isBanned: false } }),
      prisma.group.count({ where: { isBanned: true } }),
      prisma.user.count(),
      prisma.commandLog.count(),
      prisma.warn.count(),
    ]);
  return { totalGroups, activeGroups, bannedGroups, totalUsers, totalCommands, totalWarns };
}
