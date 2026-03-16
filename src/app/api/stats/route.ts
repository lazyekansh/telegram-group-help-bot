import { NextResponse } from "next/server";
import { getStats } from "@/lib/db/groups";

export async function GET() {
  try {
    return NextResponse.json(await getStats());
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
