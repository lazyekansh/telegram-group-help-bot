import { prisma } from "./client";

export async function logCommand(
  command: string,
  userId: string,
  groupId: string,
  success: boolean,
  errorMsg?: string
) {
  try {
    await prisma.commandLog.create({ data: { command, userId, groupId, success, errorMsg } });
  } catch {}
}

export async function checkRateLimit(
  key: string,
  maxRequests = 5,
  windowSeconds = 60
): Promise<boolean> {
  const now = new Date();
  const existing = await prisma.rateLimit.findUnique({ where: { key } });

  if (!existing || existing.windowEnd < now) {
    await prisma.rateLimit.upsert({
      where: { key },
      update: { count: 1, windowEnd: new Date(Date.now() + windowSeconds * 1000) },
      create: { key, count: 1, windowEnd: new Date(Date.now() + windowSeconds * 1000) },
    });
    return true;
  }

  if (existing.count >= maxRequests) return false;

  await prisma.rateLimit.update({
    where: { key },
    data: { count: existing.count + 1 },
  });
  return true;
}
