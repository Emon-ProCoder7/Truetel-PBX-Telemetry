# AI Call Notes — Phase 5: the AI analysis workflow

Built and activated 2026-11-29. New workflow **"Truetel - PBX Call AI (Ringotel + OpenAI)"**
(`6BtfHVxEXmopyyrP`) on `bizj1n3d.rcld.app`. Structurally a faithful mirror of
MC Lawyers' live reference workflow (`5DtZoOE3j33ywUFF`, read-only — never
edited), 22 nodes, same topology, adapted for Truetel:

- System prompt rewritten for Truetel (telco/IT provider, not a law firm);
  `category` enum (`ai_category`) is the 8-value Truetel set from the build
  brief, not MC Lawyers' `ai_case_type` legal categories.
- Known staff list: Jack (110), Felix (112), Alvi (113), Samprit (115),
  Emon / Toby (116), Dex (109), Mark (111), Farhan (114) — from the live
  CDR workflow's `AGENT_MAP`. Saif isn't in this list; he never appears on
  call audio.
- `deskphoneEnabled: true` from day one (Truetel demo wants every call
  transcribed, unlike MC Lawyers' phased rollout).
- Vodia domain `hosteddemo.ftcpbx.com.au`; new credential **"Truetel Vodia
  Admin"** (`WUR66rIIVgsrkIRN`) created fresh rather than reusing the
  Lumiere one, even though it's the same login, for a clean per-client
  credential trail.
- OpenAI: reused the existing **"OpenAI_Truetel"** credential
  (`6DgLeUDgKeIaLU8s`) already on this n8n account — no new OpenAI
  credential needed.
- Supabase: Truetel's own project (`fhorqpdipuippilnuelp`), same
  header-auth pattern already used by the CDR workflow's upsert nodes.
- Run token: freshly generated, required on the `/webhook/truetel-call-ai-run`
  webhook via `x-run-token` (saved nowhere in git — see the credentials
  registry note at the bottom).

## A real bug found and fixed during testing

First build placed `alwaysOutputData` inside `parameters.options` on the
three "always run even with zero results" nodes (`Get Pending Calls`,
`Get Ringotel Activities`, `Vodia Recording List`) — wrong location; it's a
top-level node property, sibling to `onError`/`retryOnFail`, not a
parameter. With it misplaced, `Get Ringotel Activities` returning 0 rows
(the normal state right now, since no real Ringotel transcript data exists
yet) silently **stopped the entire downstream chain** — n8n doesn't run a
node that receives zero input items. The very first test run "succeeded"
having only executed 4 of 22 nodes, which looked fine at a glance (green
checkmark, no error) but meant nothing was actually being processed. Caught
by checking per-node item counts, not just the execution's overall status —
moved the property to the correct top-level location on all three nodes and
re-ran; the full 22-node chain executed correctly afterward.

**Lesson for next time:** a "successful" n8n execution with far fewer nodes
in `runData` than the workflow has is a red flag worth checking before
trusting a green status.

## Testing before activation

Duplicated the real workflow as `TEST-COPY-no-write - ... - DELETE ME`:
`Save To Dashboard` replaced with a NoOp (so it writes nothing anywhere),
`goLiveAt` widened to `2026-11-01` so real historical calls would qualify,
run token/webhook path changed so it can never be hit by accident. Ran it
twice via its own webhook (`{limit: 5}`), once before and once after the
`alwaysOutputData` fix.

**After the fix**, full pipeline ran end-to-end on 5 real historical calls:
- 4 of 5 skipped with reason "No recording found on the PBX" (genuinely no
  matching Vodia recording in the matching window for those rows — correct
  behavior, not a bug).
- 1 of 5 fully processed: downloaded the real recording, ran both OpenAI
  transcriptions, called gpt-5.4-mini, and produced a correct, sensible
  result — speaker labels right (Alvi correctly identified as staff vs. the
  caller "Sushani", matching names actually in the audio), category
  `support_fault`, urgency `low`, a coherent 3-sentence summary, concrete
  action items, and a realistic follow-up email draft.
- Verified directly in Supabase afterward that this test call's row was
  still completely untouched (`ai_status`/`ai_category`/`ai_summary` all
  NULL) — the NoOp genuinely wrote nothing.

Deleted the test copy after. Reset the real workflow's `goLiveAt` to the
moment of activation (`2026-11-29T02:19:55.953Z`) and activated it — it will
not reprocess the calls used in testing, only calls from this point forward.

## Not yet confirmed

The Ringotel-transcript route (`Use Ringotel Transcript?` → `Fetch Ringotel
Transcript` → `Build Ringotel Analysis`) wasn't exercised in this test,
since there's no real `ringotel_activities` data yet (Phase 4 just went
live). Will self-confirm on the first real Ringotel call processed after a
matching transcript lands (Phase 7).

## Credentials

`n8n-instances.json`'s `webhookSecrets` for `bizj1n3d.rcld.app` now also
has the `/webhook/truetel-call-ai-run` run token (not reproduced here).
