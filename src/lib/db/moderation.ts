import { prisma } from "./client";
import { ensureUser } from "./users";

export async function addWarn(userId: string, groupId: string, warnedBy: string, reason?: string) {
  await ensureUser(userId);
  return prisma.warn.create({ data: { userId, groupId, warnedBy, reason } });
}

export async function getWarnCount(userId: string, groupId: string): Promise<number> {
  return prisma.warn.count({ where: { userId, groupId } });
}

export async function getWarns(userId: string, groupId: string) {
  return prisma.warn.findMany({
    where: { userId, groupId },
    orderBy: { createdAt: "asc" },
  });
}

export async function clearWarns(userId: string, groupId: string) {
  return prisma.warn.deleteMany({ where: { userId, groupId } });
}

export async function removeLastWarn(userId: string, groupId: string) {
  const last = await prisma.warn.findFirst({
    where: { userId, groupId },
    orderBy: { createdAt: "desc" },
  });
  if (!last) return null;
  return prisma.warn.delete({ where: { id: last.id } });
}

export async function addMute(
  userId: string,
  groupId: string,
  mutedBy: string,
  reason?: string,
  durationMs?: number
) {
  await ensureUser(userId);
  await prisma.mute.updateMany({
    where: { userId, groupId, isActive: true },
    data: { isActive: false },
  });
  return prisma.mute.create({
    data: {
      userId,
      groupId,
      mutedBy,
      reason,
      expiresAt: durationMs ? new Date(Date.now() + durationMs) : null,
    },
  });
}

export async function removeMute(userId: string, groupId: string) {
  return prisma.mute.updateMany({
    where: { userId, groupId, isActive: true },
    data: { isActive: false },
  });
}

export async function isUserMuted(userId: string, groupId: string): Promise<boolean> {
  const mute = await prisma.mute.findFirst({
    where: { userId, groupId, isActive: true },
  });
  if (!mute) return false;
  if (mute.expiresAt && mute.expiresAt < new Date()) {
    await prisma.mute.update({ where: { id: mute.id }, data: { isActive: false } });
    return false;
  }
  return true;
}

export async function addBan(userId: string, groupId: string, bannedBy: string, reason?: string) {
  await ensureUser(userId);
  return prisma.ban.upsert({
    where: { userId_groupId: { userId, groupId } },
    update: { bannedBy, reason, bannedAt: new Date() },
    create: { userId, groupId, bannedBy, reason },
  });
}

export async function removeBan(userId: string, groupId: string) {
  return prisma.ban.deleteMany({ where: { userId, groupId } });
}

export async function addBannedWord(groupId: string, word: string, addedBy: string) {
  return prisma.bannedWord.upsert({
    where: { groupId_word: { groupId, word: word.toLowerCase() } },
    update: {},
    create: { groupId, word: word.toLowerCase(), addedBy },
  });
}

export async function removeBannedWord(groupId: string, word: string) {
  return prisma.bannedWord.deleteMany({
    where: { groupId, word: word.toLowerCase() },
  });
}

export async function getBannedWords(groupId: string): Promise<string[]> {
  const rows = await prisma.bannedWord.findMany({ where: { groupId } });
  return rows.map((r) => r.word);
}

export function containsBannedWord(text: string, bannedWords: string[]): string | null {
  const lower = text.toLowerCase();
  for (const word of bannedWords) {
    if (lower.includes(word)) return word;
  }
  return null;
}
