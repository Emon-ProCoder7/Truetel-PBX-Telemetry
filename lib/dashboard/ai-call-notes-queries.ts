import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentRangeFor } from "./date-range";
import type { AiCallNote, AiCallNotesResult, AiStatus, CallSource, DashboardPeriod } from "./types";

const LIMIT = 200;

// goLiveAt on the AI workflow — only calls from this point on ever get an AI
// status, so the page only shows the demo window, not every historical call.
const GO_LIVE_AT = "2026-11-29T02:19:55.953Z";

function mapRow(row: Record<string, unknown>): AiCallNote {
  return {
    id: String(row.id),
    callId: String(row.call_id ?? ""),
    callTimestamp: String(row.call_timestamp ?? ""),
    callDirection: (row.call_direction as AiCallNote["callDirection"]) ?? null,
    agentName: (row.agent_name as string) ?? null,
    extension: (row.extension as string) ?? null,
    phoneNumber: (row.phone_number as string) ?? null,
    callStatus: (row.call_status as string) ?? null,
    totalDuration: (row.total_duration as string) ?? null,
    talkTimeSeconds: Number(row.talk_time_seconds ?? 0),
    recordingUrl: (row.recording_url as string) ?? null,
    deviceUa: (row.device_ua as string) ?? null,
    callSource: (row.call_source as CallSource) ?? null,
    aiStatus: (row.ai_status as AiStatus) ?? null,
    aiError: (row.ai_error as string) ?? null,
    transcript: (row.transcript as string) ?? null,
    aiSummary: (row.ai_summary as string) ?? null,
    aiCallerName: (row.ai_caller_name as string) ?? null,
    aiCategory: (row.ai_category as string) ?? null,
    aiUrgency: (row.ai_urgency as AiCallNote["aiUrgency"]) ?? null,
    aiSentiment: (row.ai_sentiment as AiCallNote["aiSentiment"]) ?? null,
    aiCallerIntent: (row.ai_caller_intent as string) ?? null,
    aiActionItems: Array.isArray(row.ai_action_items) ? (row.ai_action_items as string[]) : [],
    aiFollowUpEmail: (row.ai_follow_up_email as string) ?? null,
    aiModel: (row.ai_model as string) ?? null,
    aiAudioSeconds: row.ai_audio_seconds === null || row.ai_audio_seconds === undefined ? null : Number(row.ai_audio_seconds),
    aiTranscriptSource: (row.ai_transcript_source as AiCallNote["aiTranscriptSource"]) ?? null,
    aiProcessedAt: (row.ai_processed_at as string) ?? null,
  };
}

/**
 * Every call in the given period (today / this week / this month, Melbourne
 * calendar) that's also within the AI workflow's goLiveAt scope, newest
 * first. Falls back to a plain query (no AI columns) if the AI columns
 * don't exist yet on this Supabase project, so the page degrades instead of
 * crashing.
 */
export async function getAiCallNotes(period: DashboardPeriod = "today"): Promise<AiCallNotesResult> {
  const supabase = createAdminClient();
  const range = currentRangeFor(period);

  let rows: Record<string, unknown>[] = [];
  let truncated = false;

  // Within the selected date range, from goLiveAt onward, plus any older row
  // that already has an AI status (e.g. from an earlier activation window) —
  // matches the AI workflow's own goLiveAt cutoff so the page never implies
  // a call was skipped when it was simply never in scope.
  const primary = await supabase
    .from("calls")
    .select(
      "id, call_id, call_timestamp, call_direction, agent_name, extension, phone_number, call_status, total_duration, talk_time_seconds, recording_url, device_ua, call_source, ai_status, ai_error, transcript, ai_summary, ai_caller_name, ai_category, ai_urgency, ai_sentiment, ai_caller_intent, ai_action_items, ai_follow_up_email, ai_model, ai_audio_seconds, ai_transcript_source, ai_processed_at",
      { count: "exact" }
    )
    .gte("call_date", range.start)
    .lte("call_date", range.end)
    .or(`call_timestamp.gte.${GO_LIVE_AT},ai_status.not.is.null`)
    .order("call_timestamp", { ascending: false })
    .limit(LIMIT);

  if (primary.error) {
    // Columns guaranteed to exist even before migration 0013 — a fallback
    // so this page never hard-crashes if ever pointed at a Supabase project
    // that hasn't run that migration yet.
    const fallback = await supabase
      .from("calls")
      .select(
        "id, call_id, call_timestamp, call_direction, agent_name, extension, phone_number, call_status, total_duration, talk_time_seconds, recording_url",
        { count: "exact" }
      )
      .gte("call_date", range.start)
      .lte("call_date", range.end)
      .gte("call_timestamp", GO_LIVE_AT)
      .order("call_timestamp", { ascending: false })
      .limit(LIMIT);
    rows = (fallback.data as Record<string, unknown>[]) ?? [];
    truncated = (fallback.count ?? 0) > LIMIT;
  } else {
    rows = (primary.data as Record<string, unknown>[]) ?? [];
    truncated = (primary.count ?? 0) > LIMIT;
  }

  const notes = rows.map(mapRow);

  const counters = {
    calls: notes.length,
    done: notes.filter((n) => n.aiStatus === "done").length,
    viaRingotel: notes.filter((n) => n.aiStatus === "done" && n.aiTranscriptSource === "ringotel").length,
    viaOpenai: notes.filter((n) => n.aiStatus === "done" && n.aiTranscriptSource === "openai").length,
    waiting: notes.filter((n) => n.aiStatus === null).length,
    skipped: notes.filter((n) => n.aiStatus === "skipped").length,
    failed: notes.filter((n) => n.aiStatus === "failed").length,
  };

  return { notes, counters, truncated, generatedAt: new Date().toISOString(), period, range };
}
