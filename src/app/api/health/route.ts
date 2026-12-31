import { NextResponse } from "next/server";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const repo = getRepository();
  await repo.ensureSeeded();
  return NextResponse.json({
    ok: true,
    storageMode: repo.adapter.mode,
    timestamp: new Date().toISOString(),
  });
}
