"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import shellStyles from "./dashboard.module.css";
import styles from "./ai-call-notes.module.css";
import type { AiCallNote, AiCallNotesResult, DashboardPeriod } from "@/lib/dashboard/types";
import { formatClock } from "@/lib/dashboard/format";
import { AiCallNoteDetailModal } from "./AiCallNoteDetailModal";
import { PeriodTabs } from "./PeriodTabs";
import {
  IconAlertTriangle,
  IconCheckCircle,
  IconClock,
  IconDeviceApp,
  IconDeviceDesk,
  IconDeviceUnknown,
  IconPhoneIn,
  IconPhoneOut,
  IconPlay,
  IconSearch,
  IconSkip,
  IconSparkle,
  IconSpinner,
} from "./icons";

const POLL_MS = 30_000;

function shortDate(dateLike: string): string {
  const d = new Date(dateLike);
  return new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short" }).format(d);
}

function deviceInfo(callSource: AiCallNote["callSource"]): { label: string; Icon: typeof IconDeviceApp } {
  if (callSource === "ringotel") return { label: "App", Icon: IconDeviceApp };
  if (callSource === "deskphone") return { label: "Desk phone", Icon: IconDeviceDesk };
  return { label: "Unknown", Icon: IconDeviceUnknown };
}

function initials(name: string | null): string {
  if (!name) return "?";
  const parts = name.replace("/", " ").trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function statusInfo(note: AiCallNote): { label: string; tone: "good" | "warn" | "critical" | "neutral"; Icon: typeof IconClock } {
  if (note.aiStatus === "done") return { label: "Done", tone: "good", Icon: IconCheckCircle };
  if (note.aiStatus === "skipped") return { label: `Skipped${note.aiError ? ` — ${note.aiError}` : ""}`, tone: "neutral", Icon: IconSkip };
  if (note.aiStatus === "failed") return { label: `Failed${note.aiError ? ` — ${note.aiError}` : ""}`, tone: "critical", Icon: IconAlertTriangle };
  if (note.aiStatus === "processing") return { label: "Processing", tone: "warn", Icon: IconSpinner };
  const isYoungRingotel =
    note.callSource === "ringotel" && Date.now() - new Date(note.callTimestamp).getTime() < 30 * 60 * 1000;
  return isYoungRingotel
    ? { label: "Waiting for Ringotel transcript", tone: "warn", Icon: IconClock }
    : { label: "Queued", tone: "neutral", Icon: IconClock };
}

export function AiCallNotesClient({ initialData }: { initialData: AiCallNotesResult }) {
  const [period, setPeriod] = useState<DashboardPeriod>(initialData.period);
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
        const res = await fetch(`/api/ai-call-notes?period=${period}`, { cache: "no-store" });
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
    load();
    const id = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [period]);

  async function processNow() {
    setProcessing(true);
    try {
      await fetch("/api/ai-call-notes/process-now", { method: "POST" });
      await new Promise((r) => setTimeout(r, 3000));
      const res = await fetch(`/api/ai-call-notes?period=${period}`, { cache: "no-store" });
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
    <div className={shellStyles.shell}>
      <header className={shellStyles.topbar}>
        <div className={shellStyles.brandBlock}>
          <span className={shellStyles.brandTitle}>TrueTel — PBX Telemetry</span>
          <span className={shellStyles.brandSub}>AI Call Notes</span>
        </div>
        <div className={shellStyles.topbarRight}>
          <nav className={shellStyles.pageNav}>
            <Link href="/" className={shellStyles.pageNavLink}>
              Dashboard
            </Link>
            <Link href="/ai-call-notes" className={shellStyles.pageNavLink} data-active="true">
              AI Call Notes
            </Link>
          </nav>
          <PeriodTabs value={period} onChange={setPeriod} />
          <span className={shellStyles.liveStatus}>
            <span
              className={shellStyles.liveDot}
              style={isStale ? { background: "var(--critical)", boxShadow: "0 0 0 3px var(--critical-soft)" } : undefined}
            />
            {isStale ? "connection lost" : `updated ${formatClock(data.generatedAt)}`}
          </span>
        </div>
      </header>

      <div className={styles.page}>
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <span className={styles.heroEyebrow}>
              <IconSparkle width={13} height={13} />
              Automatic call intelligence
            </span>
            <span className={styles.heroTitle}>Every call, transcribed and summarised automatically</span>
            <div className={styles.flowStrip}>
              <span className={styles.flowStep}>Call</span>
              <span className={styles.flowArrow}>→</span>
              <span className={styles.flowStep}>
                <IconDeviceApp width={13} height={13} /> App / <IconDeviceDesk width={13} height={13} /> Desk phone
              </span>
              <span className={styles.flowArrow}>→</span>
              <span className={styles.flowStep}>Transcript (reused or OpenAI)</span>
              <span className={styles.flowArrow}>→</span>
              <span className={styles.flowStep}>AI notes</span>
            </div>
          </div>
          <button type="button" className={styles.processBtn} onClick={processNow} disabled={processing}>
            {processing ? <IconSpinner className={styles.spin} /> : <IconPlay />}
            {processing ? "Processing…" : "Process now"}
          </button>
        </section>

        <section className={styles.statStrip}>
          <div className={styles.statChip}>
            <span className={styles.statIcon}>
              <IconPhoneIn />
            </span>
            <span className={styles.statBody}>
              <span className={styles.statValue}>{data.counters.calls}</span>
              <span className={styles.statLabel}>
                Calls — {period === "today" ? "today" : period === "week" ? "this week" : "this month"}
              </span>
            </span>
          </div>
          <div className={styles.statChip} data-tone="good">
            <span className={styles.statIcon}>
              <IconCheckCircle />
            </span>
            <span className={styles.statBody}>
              <span className={styles.statValue}>{data.counters.done}</span>
              <span className={styles.statLabel}>AI done</span>
            </span>
          </div>
          <div className={styles.statChip} data-tone="accent">
            <span className={styles.statIcon}>
              <IconDeviceApp />
            </span>
            <span className={styles.statBody}>
              <span className={styles.statValue}>{data.counters.viaRingotel}</span>
              <span className={styles.statLabel}>Via Ringotel</span>
            </span>
          </div>
          <div className={styles.statChip}>
            <span className={styles.statIcon}>
              <IconSparkle />
            </span>
            <span className={styles.statBody}>
              <span className={styles.statValue}>{data.counters.viaOpenai}</span>
              <span className={styles.statLabel}>Via OpenAI</span>
            </span>
          </div>
          <div className={styles.statChip} data-tone="warn">
            <span className={styles.statIcon}>
              <IconClock />
            </span>
            <span className={styles.statBody}>
              <span className={styles.statValue}>{data.counters.waiting}</span>
              <span className={styles.statLabel}>Waiting</span>
            </span>
          </div>
          <div className={styles.statChip}>
            <span className={styles.statIcon}>
              <IconSkip />
            </span>
            <span className={styles.statBody}>
              <span className={styles.statValue}>{data.counters.skipped}</span>
              <span className={styles.statLabel}>Skipped</span>
            </span>
          </div>
          <div className={styles.statChip} data-tone="critical">
            <span className={styles.statIcon}>
              <IconAlertTriangle />
            </span>
            <span className={styles.statBody}>
              <span className={styles.statValue}>{data.counters.failed}</span>
              <span className={styles.statLabel}>Failed</span>
            </span>
          </div>
        </section>

        <section className={styles.toolbar}>
          <div className={styles.searchField}>
            <IconSearch className={styles.searchIcon} />
            <input
              className={styles.searchInput}
              placeholder="Search number or name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className={styles.selectField}>
            <select className={styles.select} value={deviceFilter} onChange={(e) => setDeviceFilter(e.target.value as typeof deviceFilter)}>
              <option value="all">All devices</option>
              <option value="ringotel">App</option>
              <option value="deskphone">Desk phone</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
          <div className={styles.selectField}>
            <select className={styles.select} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.selectField}>
            <select className={styles.select} value={urgencyFilter} onChange={(e) => setUrgencyFilter(e.target.value)}>
              <option value="all">All urgency</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div className={styles.selectField}>
            <select className={styles.select} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="queued">Queued / waiting</option>
              <option value="done">Done</option>
              <option value="skipped">Skipped</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <label className={styles.toggle}>
            <input type="checkbox" checked={aiOnly} onChange={(e) => setAiOnly(e.target.checked)} />
            AI notes only
          </label>
        </section>

        <div className={styles.tableCard}>
          {filtered.length === 0 ? (
            <div className={styles.emptyState}>
              <IconSparkle className={styles.emptyIcon} width={28} height={28} />
              <span>No calls match these filters.</span>
            </div>
          ) : (
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Staff</th>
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
                    const status = statusInfo(note);
                    const device = deviceInfo(note.callSource);
                    const DirIcon = note.callDirection === "Inbound" ? IconPhoneIn : IconPhoneOut;
                    return (
                      <tr key={note.id} className={styles.row} onClick={() => setOpenNote(note)}>
                        <td className={styles.timeCell}>
                          {shortDate(note.callTimestamp)} {formatClock(note.callTimestamp)}
                        </td>
                        <td>
                          <div className={styles.staffCell}>
                            <span className={styles.avatar}>{initials(note.agentName)}</span>
                            <span className={styles.staffName}>
                              {note.agentName ?? "Unassigned"}
                              <span className={styles.staffExt}>ext {note.extension ?? "—"}</span>
                            </span>
                          </div>
                        </td>
                        <td className={styles.phoneCell}>
                          <span className={styles.pill} data-dir={note.callDirection ?? "Outbound"}>
                            <DirIcon width={11} height={11} />
                            {note.phoneNumber ?? "—"}
                          </span>
                          {note.aiCallerName ? <div className={styles.callerName}>{note.aiCallerName}</div> : null}
                        </td>
                        <td className={styles.timeCell}>{note.totalDuration ?? "—"}</td>
                        <td>
                          <span className={styles.pill} data-device={note.callSource ?? "unknown"}>
                            <device.Icon width={11} height={11} />
                            {device.label}
                          </span>
                        </td>
                        <td>{note.aiTranscriptSource ? (note.aiTranscriptSource === "ringotel" ? "Ringotel" : "OpenAI") : "—"}</td>
                        <td>
                          <span className={styles.pill} data-tone={status.tone}>
                            <status.Icon width={11} height={11} />
                            {status.label}
                          </span>
                        </td>
                        <td>
                          {note.aiCategory ? (
                            <span className={styles.pill} data-category={note.aiCategory}>
                              <span className={styles.dot} />
                              {note.aiCategory.replace(/_/g, " ")}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          {note.aiUrgency ? (
                            <span className={styles.pill} data-urgency={note.aiUrgency}>
                              {note.aiUrgency}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          {note.aiSentiment ? (
                            <span className={styles.sentimentDot} data-sentiment={note.aiSentiment}>
                              <span className={styles.dot} />
                              {note.aiSentiment}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className={styles.summaryCell}>{note.aiSummary ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {openNote ? <AiCallNoteDetailModal note={openNote} onClose={() => setOpenNote(null)} /> : null}
    </div>
  );
}
