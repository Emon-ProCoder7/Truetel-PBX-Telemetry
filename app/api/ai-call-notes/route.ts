import "server-only";
import { getAiCallNotes } from "@/lib/dashboard/ai-call-notes-queries";

export async function GET() {
  try {
    const result = await getAiCallNotes();
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Failed to load AI call notes" }, { status: 500 });
  }
}
