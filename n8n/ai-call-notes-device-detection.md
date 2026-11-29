# AI Call Notes — Phase 3: device detection

Added to the live CDR workflow ("GHL Outcome Sync- pbx", `D2w2SlTg9hc4sOnb`,
`bizj1n3d.rcld.app`) on 2026-11-29. Backed up first to
`n8n/backups/D2w2SlTg9hc4sOnb_pre-ai-call-notes_<timestamp>.json` (gitignored —
contains live credentials, local-only).

**What changed:** all three row-builder Code nodes (`Code in JavaScript5/6/7`)
now also compute `deviceUa`/`callSource` right after the existing `rawExt`
line, using the full `body.extensionlegs` array (not just `extensionlegs[0]`,
which only `rawExt`/`agentName` use):

```js
const allLegs = body.extensionlegs || [];
const answeredLeg = allLegs.find(l => String(l.extension) === String(rawExt) && Number(l.connect || 0) > 0)
  || allLegs.find(l => String(l.extension) === String(rawExt)) || allLegs[0] || {};
const deviceUa = answeredLeg.ua || null;
const callSource = !deviceUa ? 'unknown' : (/smile cti|ringotel/i.test(deviceUa) ? 'ringotel' : 'deskphone');
```

Both fields are added to the returned `json` object, and to the matching
upsert node's (`HTTP Request19/20/21`) `jsonBody` as `device_ua`/`call_source`.

**Real values confirmed** from 40 recent live calls before writing this:
`"Smile CTI Server"` (71 legs — the Ringotel app; the primary way staff
answer) and `"Yealink SIP-T54W 96.86.0.157"` / `"Yealink SIP-T58W 150.86.0.5"`
(21 legs — desk phones). No literal "ringotel" string ever appears in real
`ua` values; the regex's `|ringotel` alternation is defensive, not load-bearing.

**Verified before and after the push:** diffed the live workflow against the
pre-edit backup node-by-node. Every node other than the 6 touched (3 Code +
3 HTTP Request) came back byte-identical, and `connections` was unchanged —
the GHL Outcome Sync branch and its hourly trigger were never touched.

**Not yet confirmed:** a real call writing `device_ua`/`call_source` into a
live `calls` row (needs the next real inbound/outbound call — will self-verify
during the Phase 7 live demo test, or opportunistically before then).
