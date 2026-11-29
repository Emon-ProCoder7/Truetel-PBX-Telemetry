# AI Call Notes — Phase 4: Ringotel intake

Built 2026-11-29. Two pieces, both on `bizj1n3d.rcld.app`:

## New workflow: "Truetel - Ringotel Activity Intake (transcripts)" (`9ny3fRkiSktnugFv`)

Webhook POST `/webhook/truetel-ringotel-intake` → Code "Map" → HTTP upsert to
`ringotel_activities?on_conflict=call_id` (`Prefer: resolution=merge-duplicates`).
The Map node validates a custom header (`x-truetel-intake-key`, a freshly
generated random secret — see below), not Ringotel's own `api_token`.
Secures a real token to only the fields each event actually carries (via a
`set()` helper that skips undefined/null/empty values), so a later event's
fields layer onto an earlier one without wiping already-known fields like
`transcription_url` — PostgREST's partial-upsert behavior does this correctly
as long as the JSON body only includes the keys you want touched.

**Verified end-to-end** with a synthetic event sent directly to this
workflow's own URL (safe — writes only to the brand-new, empty
`ringotel_activities` table, never touches GHL or any real contact): caught
and fixed a shell-escaping bug on the first attempt (a bash heredoc mangled
`$input` into an empty string inside the Code node — switched to writing the
patch as a `.js` file instead of an inline `node -e` string to avoid this
class of bug going forward), then confirmed the row landed with every field
correctly mapped, and deleted the test row after.

## Why not Ringotel's own `api_token`

Checked the real Ringotel webhook events live (`g07mV5CxgdM0DLni`'s recent
executions) before building this: `body.api_token` is present in the shape
but **empty** for Truetel's org — confirmed again in the Ringotel shell
(Connection shows the org is `hosteddemo.ftcpbx.com.au` / `truetelcloudapp`,
Integrations → Webhook → the one enabled integration, ID `Callstat_Webhook`,
has a blank API Token field). Also confirmed there: the Ringotel UI only
allows **one** Webhook integration per organization — the "add a second one"
option the build brief's Phase 4(a) path assumed doesn't exist in the
product. So this uses Phase 4's option (b): forward instead of a second
integration.

## Patched: "Ringotel summary" (`g07mV5CxgdM0DLni`) — one new node, nothing else touched

Backed up first to `n8n/backups/g07mV5CxgdM0DLni_pre-ai-call-notes_<timestamp>.json`
(gitignored). Added one new node, **"Forward to AI Call Notes Intake"**
(native HTTP Request, `onError: continueRegularOutput`, 5s timeout, never
throws into the main flow), fed from the existing Webhook node's output in
parallel alongside the original Filter branch — not chained after it, not
replacing it. Diffed live-vs-backup after the push: every original node's
`parameters` came back byte-identical, only one node was added, and the
Webhook node's `connections` now fan out to both `Filter` (unchanged) and the
new node.

**Not yet confirmed:** a real Ringotel call producing a `ringotel_activities`
row with `transcription_url` filled via this forward path specifically
(the intake workflow itself is proven; the forward branch is wired and
diff-verified but not yet exercised by a real production event). Did not
synthetically test against the live `/webhook/ringotel` URL on purpose — a
fake `UpdateActivity` event sent there would also hit the real "Create GHL
Task" nodes downstream of the Filter, same category of risk as Felix's
ext-112 auto-contact-creation. Will self-confirm on the next real call
(Phase 7).

## Credentials

New entry in `n8n-instances.json`'s `webhookSecrets` for `bizj1n3d.rcld.app`:
"Truetel Ringotel Activity Intake" — a freshly generated random token, used
only for this internal n8n-to-n8n forward, not Ringotel's own (unset) token.
