import { getAiCallNotes } from "@/lib/dashboard/ai-call-notes-queries";
import { AiCallNotesClient } from "@/components/dashboard/AiCallNotesClient";

export const dynamic = "force-dynamic";

export default async function AiCallNotesPage() {
  const data = await getAiCallNotes();
  return <AiCallNotesClient initialData={data} />;
}
