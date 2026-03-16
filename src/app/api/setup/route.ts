import { NextRequest, NextResponse } from "next/server";
import { setWebhook } from "@/lib/bot/telegram";

export async function GET(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get("secret");
  if (secret !== process.env.SETUP_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const host = req.headers.get("host");
  const webhookUrl = `https://${host}/api/webhook`;
  const result = await setWebhook(webhookUrl, process.env.WEBHOOK_SECRET!);
  return NextResponse.json({ webhookUrl, result });
}
