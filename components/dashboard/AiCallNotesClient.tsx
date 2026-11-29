"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "./dashboard.module.css";
import type { AiCallNote, AiCallNotesResult } from "@/lib/dashboard/types";
import { formatClock } from "@/lib/dashboard/format";
import { AiCallNoteDetailModal } from "./AiCallNoteDetailModal";

const POLL_MS = 30_000;

function shortDate(dateLike: string): string {
  const d = new Date(dateLike);
  return new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short" }).format(d);
}

function deviceLabel(callSource: AiCallNote["callSource"]): string {
  if (callSource === "ringotel") return "App";
  if (callSource === "deskphone") return "Desk phone";
  return "Unknown";
}

function statusLabel(note: AiCallNote): { label: string; tone: "good" | "warn" | "critical" | "neutral" } {
  if (note.aiStatus === "done") return { label: "Done", tone: "good" };
  if (note.aiStatus === "skipped") return { label: `Skipped${note.aiError ? ` — ${note.aiError}` : ""}`, tone: "neutral" };
  if (note.aiStatus === "failed") return { label: `Failed${note.aiError ? ` — ${note.aiError}` : ""}`, tone: "critical" };
  if (note.aiStatus === "processing") return { label: "Processing", tone: "warn" };
  // ai_status is null: either genuinely queued, or (for a fresh Ringotel
  // app call) still waiting on the phone app's own transcript to arrive.
  const isYoungRingotel =
    note.callSource === "ringotel" && Date.now() - new Date(note.callTimestamp).getTime() < 30 * 60 * 1000;
  return isYoungRingotel ? { label: "Waiting for Ringotel transcript", tone: "warn" } : { label: "Queued", tone: "neutral" };
}

export function AiCallNotesClient({ initialData }: { initialData: AiCallNotesResult }) {
  const [data, setData] = useState(initialData);
  const [isStale, setIsStale] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [deviceFilter, setDeviceFilter] = useState<"all" | "ringotel" | "deskphone" | "unknown">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [urgencyFilter, setUrgencyFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [aiOnly, setAiOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [openNote, setOpenNote] = useState<AiCallNote | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/ai-call-notes", { cache: "no-store" });
        if (!res.ok) throw new Error(`status ${res.status}`);
        const json = (await res.json()) as AiCallNotesResult;
        if (!cancelled) {
          setData(json);
          setIsStale(false);
        }
      } catch {
        if (!cancelled) setIsStale(true);
      }
    }
    const id = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  async function processNow() {
    setProcessing(true);
    try {
      await fetch("/api/ai-call-notes/process-now", { method: "POST" });
      await new Promise((r) => setTimeout(r, 3000));
      const res = await fetch("/api/ai-call-notes", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as AiCallNotesResult);
    } finally {
      setProcessing(false);
    }
  }

  const categories = useMemo(
    () => Array.from(new Set(data.notes.map((n) => n.aiCategory).filter((c): c is string => Boolean(c)))).sort(),
    [data.notes],
  );

  const filtered = useMemo(() => {
    return data.notes.filter((n) => {
      if (deviceFilter !== "all" && (n.callSource ?? "unknown") !== deviceFilter) return false;
      if (categoryFilter !== "all" && n.aiCategory !== categoryFilter) return false;
      if (urgencyFilter !== "all" && n.aiUrgency !== urgencyFilter) return false;
      if (statusFilter !== "all") {
        const effective = n.aiStatus ?? "queued";
        if (statusFilter !== effective) return false;
      }
      if (aiOnly && n.aiStatus !== "done") return false;
      if (search) {
        const q = search.toLowerCase();
        const haystack = `${n.phoneNumber ?? ""} ${n.agentName ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data.notes, deviceFilter, categoryFilter, urgencyFilter, statusFilter, aiOnly, search]);

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.brandBlock}>
          <span className={styles.brandTitle}>TrueTel — PBX Telemetry</span>
          <span className={styles.brandSub}>AI Call Notes</span>
        </div>
        <div className={styles.topbarRight}>
          <nav className={styles.pageNav}>
            <Link href="/" className={styles.pageNavLink}>
              Dashboard
            </Link>
            <Link href="/ai-call-notes" className={styles.pageNavLink} data-active="true">
              AI Call Notes
            </Link>
          </nav>
          <span className={styles.liveStatus}>
            <span
              className={styles.liveDot}
              style={isStale ? { background: "var(--critical)", boxShadow: "0 0 0 3px var(--critical-soft)" } : undefined}
            />
            {isStale ? "connection lost" : `updated ${formatClock(data.generatedAt)}`}
          </span>
        </div>
      </header>

      <div className={styles.resultsPanel}>
        <div className={styles.resultsHead}>
          <div className={styles.resultsTitleGroup}>
            <span className={styles.resultsTitle}>Every call, transcribed and summarised automatically</span>
            <span className={styles.resultsSub}>
              Call → Device detected (App / Desk phone) → Transcript (Ringotel reused / OpenAI) → AI notes. Ringotel
              transcripts usually arrive 1–3 minutes after hang-up.
            </span>
          </div>
          <button type="button" className={styles.csvDownloadBtn} onClick={processNow} disabled={processing}>
            {processing ? "Processing…" : "Process now"}
          </button>
        </div>

        <div className={styles.resultsKpiRow} style={{ gridTemplateColumns: "repeat(7, 1fr)" }}>
          <div className={styles.resultsKpiTile}>
            <div className={styles.resultsKpiLabel}>Calls</div>
            <div className={styles.resultsKpiValue}>{data.counters.calls}</div>
          </div>
          <div className={styles.resultsKpiTile}>
            <div className={styles.resultsKpiLabel}>AI done</div>
            <div className={styles.resultsKpiValue} data-tone="good">
              {data.counters.done}
            </div>
          </div>
          <div className={styles.resultsKpiTile}>
            <div className={styles.resultsKpiLabel}>Via Ringotel</div>
            <div className={styles.resultsKpiValue}>{data.counters.viaRingotel}</div>
          </div>
          <div className={styles.resultsKpiTile}>
            <div className={styles.resultsKpiLabel}>Via OpenAI</div>
            <div className={styles.resultsKpiValue}>{data.counters.viaOpenai}</div>
          </div>
          <div className={styles.resultsKpiTile}>
            <div className={styles.resultsKpiLabel}>Waiting</div>
            <div className={styles.resultsKpiValue} data-tone="warn">
              {data.counters.waiting}
            </div>
          </div>
          <div className={styles.resultsKpiTile}>
            <div className={styles.resultsKpiLabel}>Skipped</div>
            <div className={styles.resultsKpiValue}>{data.counters.skipped}</div>
          </div>
          <div className={styles.resultsKpiTile}>
            <div className={styles.resultsKpiLabel}>Failed</div>
            <div className={styles.resultsKpiValue} data-tone="critical">
              {data.counters.failed}
            </div>
          </div>
        </div>

        <div className={styles.logToolbar} style={{ flexWrap: "wrap" }}>
          <select className={styles.monthSelect} value={deviceFilter} onChange={(e) => setDeviceFilter(e.target.value as typeof deviceFilter)}>
            <option value="all">All devices</option>
            <option value="ringotel">App</option>
            <option value="deskphone">Desk phone</option>
            <option value="unknown">Unknown</option>
          </select>
          <select className={styles.monthSelect} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select className={styles.monthSelect} value={urgencyFilter} onChange={(e) => setUrgencyFilter(e.target.value)}>
            <option value="all">All urgency</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select className={styles.monthSelect} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="queued">Queued / waiting</option>
            <option value="done">Done</option>
            <option value="skipped">Skipped</option>
            <option value="failed">Failed</option>
          </select>
          <label className={styles.aiOnlyToggle}>
            <input type="checkbox" checked={aiOnly} onChange={(e) => setAiOnly(e.target.checked)} />
            AI notes only
          </label>
          <input
            className={styles.monthSelect}
            style={{ flex: "1 1 180px" }}
            placeholder="Search number or name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {filtered.length === 0 ? (
          <div className={styles.modalStatusRow}>No calls match these filters.</div>
        ) : (
          <table className={styles.repTable}>
            <thead>
              <tr>
                <th>Time</th>
                <th>Direction</th>
                <th>Staff / ext</th>
                <th>Caller</th>
                <th>Duration</th>
                <th>Device</th>
                <th>Source</th>
                <th>Status</th>
                <th>Category</th>
                <th>Urgency</th>
                <th>Sentiment</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((note) => {
                const status = statusLabel(note);
                return (
                  <tr key={note.id} className={styles.repRowClickable} onClick={() => setOpenNote(note)}>
                    <td className={styles.cellNum}>
                      {shortDate(note.callTimestamp)} {formatClock(note.callTimestamp)}
                    </td>
                    <td>
                      <span className={styles.dirBadge} data-dir={note.callDirection ?? "Outbound"}>
                        {note.callDirection ?? "Unknown"}
                      </span>
                    </td>
                    <td>
                      {note.agentName ?? "—"} ({note.extension ?? "—"})
                    </td>
                    <td className={styles.cellNum}>{note.phoneNumber ?? "—"}</td>
                    <td className={styles.cellNum}>{note.totalDuration ?? "—"}</td>
                    <td>
                      <span className={styles.deviceBadge} data-device={note.callSource ?? "unknown"}>
                        {deviceLabel(note.callSource)}
                      </span>
                    </td>
                    <td>{note.aiTranscriptSource ? (note.aiTranscriptSource === "ringotel" ? "Ringotel" : "OpenAI") : "—"}</td>
                    <td>
                      <span className={styles.statusChip} data-tone={status.tone}>
                        {status.label}
                      </span>
                    </td>
                    <td>{note.aiCategory ?? "—"}</td>
                    <td>
                      {note.aiUrgency ? (
                        <span className={styles.urgencyChip} data-level={note.aiUrgency}>
                          {note.aiUrgency}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{note.aiSentiment ?? "—"}</td>
                    <td className={styles.summaryCell}>{note.aiSummary ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {openNote ? <AiCallNoteDetailModal note={openNote} onClose={() => setOpenNote(null)} /> : null}
    </div>
  );
}
