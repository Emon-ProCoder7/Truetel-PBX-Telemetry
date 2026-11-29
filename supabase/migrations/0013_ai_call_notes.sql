-- AI Call Notes: every call gets an automatic transcript, summary, category,
-- urgency, sentiment, action items and a draft follow-up email. Columns are
-- additive and nullable so the existing CDR/GHL pipeline and portal pages
-- keep working untouched. `ai_status` null means "not yet picked up by the
-- AI workflow" (not "pending" — that value is reserved for a row the AI
-- workflow has explicitly queued but not started). device_ua/call_source
-- are filled by the CDR workflow's device-detection patch (Phase 3);
-- ai_transcript_source records which path produced the transcript actually
-- used (Ringotel's own transcription vs. OpenAI).

alter table public.calls
  add column if not exists recording_id bigint,
  add column if not exists ai_status text check (ai_status in ('pending','processing','done','failed','skipped')),
  add column if not exists ai_error text,
  add column if not exists transcript text,
  add column if not exists ai_summary text,
  add column if not exists ai_category text,
  add column if not exists ai_urgency text check (ai_urgency in ('low','medium','high')),
  add column if not exists ai_sentiment text check (ai_sentiment in ('positive','neutral','negative')),
  add column if not exists ai_caller_intent text,
  add column if not exists ai_action_items jsonb,
  add column if not exists ai_follow_up_email text,
  add column if not exists ai_model text,
  add column if not exists ai_audio_seconds numeric,
  add column if not exists ai_processed_at timestamptz,
  add column if not exists device_ua text,
  add column if not exists call_source text check (call_source in ('ringotel','deskphone','unknown')),
  add column if not exists ai_transcript_source text check (ai_transcript_source in ('ringotel','openai'));

create index if not exists calls_ai_status_idx on public.calls (ai_status);
create index if not exists calls_call_source_idx on public.calls (call_source);

-- Ringotel AI Assistant activity events (Start/Stop/Create/UpdateActivity),
-- upserted by the new "Truetel - Ringotel Activity Intake" workflow.
-- One row per Ringotel call_id; the later event's extension wins (ring
-- groups can ring extension 110 on start and connect on 112, for example).
create table if not exists public.ringotel_activities (
  call_id text primary key,
  domain text,
  connection_name text,
  extension text,
  activity_type text,
  caller_number text,
  called_number text,
  call_start timestamptz,
  call_end timestamptz,
  call_duration_seconds integer,
  call_cause text,
  subject text,
  summary text,
  transcription_url text,
  recording_url text,
  matched_call_uuid uuid,
  first_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ringotel_activities_ext_start_idx on public.ringotel_activities (extension, call_start);

-- RLS on, no policies: anon/authenticated see nothing, same posture as
-- every other table here. n8n and the portal both use the service_role key.
alter table public.ringotel_activities enable row level security;
