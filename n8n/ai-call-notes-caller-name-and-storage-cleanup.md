# Caller name extraction, diarize paused, storage cleanup (2026-11-30)

## Diarize paused

`Transcribe Speakers (diarize)` is now disabled on the main workflow
(`6BtfHVxEXmopyyrP`), per request, until this OpenAI org's daily quota for
`gpt-4o-transcribe-diarize` naturally rises. With the node disabled, calls
never attempt that API call at all (no more guaranteed 429s or wasted retry
delay); the already-built fallback in `Build Analysis Request` treats every
call as non-diarized, so every call still gets a full summary, category,
urgency, action items and follow-up email from the plain `gpt-transcribe`
transcript, just without the staff/caller speaker-split chat-bubble view.

To re-enable once the quota allows it: set `disabled: false` on that node
via the n8n API (or the editor UI) and redeploy nothing else, no other
change is needed.

Backup: `n8n/backups/6BtfHVxEXmopyyrP_pre-disable-diarize_*.json`

## Caller name extraction

Added a new `caller_name` field to both analysis prompts (`Build Analysis
Request` for the OpenAI path, `Build Ringotel Analysis` for the Ringotel
path) and to `Prepare AI Result`'s patch. The AI only fills this in when the
caller actually states their name or is addressed by it during the call
(e.g. "Hi, it's John", "thanks John"); it never guesses from the phone
number or anything else. Stored as `calls.ai_caller_name` (migration
`0014_ai_caller_name.sql`), surfaced in the AI Call Notes table (under the
phone number) and in the detail modal's Summary tab.

Verified against a real call: reset a done call back to pending, reprocessed
it, and confirmed `ai_caller_name: "Terry"` was correctly extracted from a
transcript where staff said "hi Terry, how are you?".

Backup: `n8n/backups/6BtfHVxEXmopyyrP_pre-caller-name_*.json`

## Storage cleanup and automated retention

Supabase Storage (the `call-recordings` bucket, holding every call's raw WAV
file) had grown to ~2.1 GB, over the Free plan's 1 GB limit, triggering a
quota-overage warning with projects restricted from 28 Dec 2026 if it stayed
over. Root cause: the app already has a daily cleanup cron
(`app/api/cron/cleanup-recordings`, scheduled in `vercel.json` at 16:00 UTC)
that deletes a call's recording file and clears `recording_url` once the
call is older than `RECORDING_RETENTION_DAYS`, but that env var had been set
to a value high enough that, combined with only ~5 weeks of data existing so
far, nothing had ever actually been old enough to delete.

Fixes:
- One-off manual cleanup (same logic as the cron route, run directly against
  Supabase): deleted recordings for every call before 2026-11-23 (user-
  approved 7-day retention). 1,012 files removed across two passes (first
  pass capped at PostgREST's 1000-row default, second pass caught the
  remaining 172). Storage dropped from ~2.1 GB to ~0.6 GB.
- `RECORDING_RETENTION_DAYS` set to `7` in Vercel's Production env vars
  (previously a stale higher value), so the existing daily cron now actually
  enforces a 7-day retention going forward automatically. No code change was
  needed, since the cron job and its deletion logic already existed; only
  the retention value was wrong.
- At the observed call volume (roughly 50-190 MB/day recorded), 7-day
  retention keeps steady-state storage comfortably under the 1 GB limit with
  margin for continued volume growth as the feature rolls out further.

No further action needed for this to keep working; the daily cron now
self-enforces the limit. If volume grows enough that 7 days stops being
enough margin, lower `RECORDING_RETENTION_DAYS` further (or upgrade the
Supabase plan) rather than disabling the cron.
