import { prisma } from "./client";

export async function upsertUser(from: any) {
  if (!from || from.is_bot) return null;
  return prisma.user.upsert({
    where: { id: String(from.id) },
    update: {
      username: from.username || null,
      firstName: from.first_name || "Unknown",
      lastName: from.last_name || null,
    },
    create: {
      id: String(from.id),
      username: from.username || null,
      firstName: from.first_name || "Unknown",
      lastName: from.last_name || null,
    },
  });
}

export async function ensureUser(userId: string) {
  return prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, firstName: "Unknown" },
  });
}

export function isOwner(userId: string): boolean {
  return userId === process.env.OWNER_ID;
}

export async function isGlobalAdmin(userId: string): Promise<boolean> {
  if (isOwner(userId)) return true;
  const a = await prisma.globalAdmin.findUnique({ where: { userId } });
  return !!a;
}

export async function addGlobalAdmin(userId: string, addedBy: string) {
  await ensureUser(userId);
  return prisma.globalAdmin.upsert({
    where: { userId },
    update: { addedBy },
    create: { userId, addedBy },
  });
}

export async function removeGlobalAdmin(userId: string) {
  return prisma.globalAdmin.delete({ where: { userId } }).catch(() => null);
}

export async function listGlobalAdmins() {
  return prisma.globalAdmin.findMany({ include: { user: true } });
}
