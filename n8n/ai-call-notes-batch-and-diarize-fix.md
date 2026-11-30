# AI Call Notes: batch-save bug and diarize fallback (2026-11-30)

## What broke

Real call volume ramped up heavily today (dozens of calls, mostly Felix's
extension). Two separate bugs combined to make most calls never show a
transcript, summary or action items even though OpenAI had already been
billed for them:

1. **Daily rate limit on `gpt-4o-transcribe-diarize`.** This org's quota for
   that specific model is 50 requests/day (confirmed via the rate-limit
   headers OpenAI returns, not a guess). Once the 50 calls/day cap was hit,
   every further call's diarize (speaker-split) request returned HTTP 429.
   `Build Analysis Request` treated any diarize failure as a hard failure for
   the whole call, even though the plain `gpt-transcribe` transcript had
   already succeeded. Every call after the 50th diarize call of the day was
   marked `ai_status: 'failed'`.

2. **Only one result per batch was ever saved, independent of bug 1.**
   `Prepare AI Result` and `Prepare Failure` are both n8n Code nodes set to
   "Run Once for All Items", meaning they execute once per workflow run, not
   once per item, and must loop over every input item themselves and return
   an array. Both were instead written as if they ran once per item
   (`$('Transcribed OK?').item`, bare `$json`, `return { json: {...} }`
   instead of an array). With a single pending call per run this silently
   worked by accident. With 10-15 pending calls per run (today's real
   volume), n8n only kept the first item's output; the other 9-14 calls had
   already gone through transcription and the OpenAI analysis call (so the
   cost was spent) but their results were discarded before ever reaching
   `Save To Dashboard`. This is why calls appeared stuck with no summary or
   action items even when nothing had errored.

## The fix

- `Build Analysis Request`: only treat the word-level transcript
  (`gpt-transcribe`) as required. If the diarize call failed or returned no
  segments, degrade to an unlabelled transcript (`diarized: false`) instead
  of failing the call. The analysis prompt falls back to the plain
  "ACCURATE WORDS" transcript alone.
- `Prepare AI Result`: rewritten to loop over every item via
  `$('Transcribed OK?').all()` / `$input.all()` and return one output item
  per input item. When `diarized` is false, the saved `transcript` field is
  the plain merged text instead of per-speaker `staff:`/`caller:` lines, and
  `ai_model` says "(no speaker split)" so it's visible in the data which
  calls got the full treatment and which didn't.
- `Prepare Failure`: same fix, maps over every item via `$input.all()`.
- `components/dashboard/AiCallNoteDetailModal.tsx`: the Transcript tab now
  falls back to showing the raw transcript text (no speaker split) instead
  of "No transcript available." when no `staff:`/`caller:` lines parse out
  but a transcript string exists.
- `Config` node: `ringotelWaitMinutes` shortened from 30 to 5 (separate,
  earlier change today) so the OpenAI fallback kicks in faster during active
  testing.

## Verification

- Reset the two calls that had failed with the diarize 429 back to
  `ai_status: null` and re-ran the workflow: both completed successfully
  with `ai_transcript_source: openai` and the "(no speaker split)" model
  tag, since diarize was still exhausted for the day.
- Triggered a full batch run with 10-12 pending calls at once (the condition
  that exposed bug 2). Inspected the execution's node-level `runData`
  directly: `Transcribed OK?` had 10 items in, `Prepare AI Result` produced
  all 10 (previously would have produced 1), `Save To Dashboard` received
  all 10. Confirmed in Supabase immediately after: 20 of today's calls moved
  to `ai_status: 'done'` with summaries, categories, urgency and action
  items populated.

## Backups

- `n8n/backups/6BtfHVxEXmopyyrP_pre-wait-shorten_*.json`
- `n8n/backups/6BtfHVxEXmopyyrP_pre-diarize-fallback-fix_*.json`
- `n8n/backups/6BtfHVxEXmopyyrP_pre-multi-item-fix_*.json`

## Still open

- `gpt-4o-transcribe-diarize`'s 50/day cap will keep being hit on busy days
  until this OpenAI org's usage tier increases (happens automatically with
  more spend/time on the account, outside our control). Until then, calls
  that exhaust the daily diarize quota still get a correct summary, category,
  urgency, action items and follow-up email, just without the speaker-split
  chat-bubble transcript view.
- The 9 calls still `ai_status: null` after this fix are genuinely within
  their 5-minute Ringotel wait window or awaiting the next scheduled run,
  not stuck.
