import "server-only";
import type { NextRequest } from "next/server";
import { getAiCallNotes } from "@/lib/dashboard/ai-call-notes-queries";
import type { DashboardPeriod } from "@/lib/dashboard/types";

const VALID_PERIODS: DashboardPeriod[] = ["today", "week", "month"];

export async function GET(request: NextRequest) {
  const periodParam = request.nextUrl.searchParams.get("period") ?? "today";

  if (!VALID_PERIODS.includes(periodParam as DashboardPeriod)) {
    return Response.json({ error: "invalid period" }, { status: 400 });
  }

  try {
    const result = await getAiCallNotes(periodParam as DashboardPeriod);
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Failed to load AI call notes" }, { status: 500 });
  }
}
