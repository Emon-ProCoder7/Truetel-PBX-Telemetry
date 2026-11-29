"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import styles from "./dashboard.module.css";
import type { AiCallNote } from "@/lib/dashboard/types";
import { formatClock } from "@/lib/dashboard/format";

function shortDate(dateLike: string): string {
  const d = new Date(dateLike);
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Melbourne",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

function parseTranscript(transcript: string | null): { speaker: "staff" | "caller"; text: string }[] {
  if (!transcript) return [];
  return transcript
    .split("\n")
    .map((line) => {
      const m = line.match(/^(staff|caller):\s*(.*)$/i);
      if (!m) return null;
      return { speaker: m[1].toLowerCase() as "staff" | "caller", text: m[2] };
    })
    .filter((l): l is { speaker: "staff" | "caller"; text: string } => l !== null);
}

export function AiCallNoteDetailModal({ note, onClose }: { note: AiCallNote; onClose: () => void }) {
  const [tab, setTab] = useState<"summary" | "email" | "transcript">("summary");
  const [copied, setCopied] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const turns = parseTranscript(note.transcript);

  function copyAsNote() {
    const lines = [
      `Call with ${note.phoneNumber ?? "unknown number"} — ${shortDate(note.callTimestamp)} ${formatClock(note.callTimestamp)}`,
      `Staff: ${note.agentName ?? "Unknown"}`,
      "",
      note.aiSummary ?? "",
      "",
      note.aiActionItems.length ? "Action items:" : "",
      ...note.aiActionItems.map((a) => `- ${a}`),
    ].filter((l) => l !== "");
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  function copyEmail() {
    navigator.clipboard.writeText(note.aiFollowUpEmail ?? "");
  }

  return (
    <AnimatePresence>
      <motion.div
        className={styles.modalOverlay}
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
      >
        <motion.div
          className={styles.modalPanel}
          role="dialog"
          aria-modal="true"
          aria-label={`Call notes for ${note.phoneNumber ?? "call"}`}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className={styles.modalHeader}>
            <div>
              <div className={styles.modalTitle}>{note.phoneNumber ?? "Unknown number"}</div>
              <div className={styles.modalSub}>
                {shortDate(note.callTimestamp)} {formatClock(note.callTimestamp)} · {note.agentName ?? "Unassigned"} ·{" "}
                {note.callDirection ?? "Unknown"}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className={styles.modalTabs} role="tablist" aria-label="Call note view">
                <button className={styles.modalTab} data-active={tab === "summary"} role="tab" aria-selected={tab === "summary"} onClick={() => setTab("summary")}>
                  Summary & actions
                </button>
                <button className={styles.modalTab} data-active={tab === "email"} role="tab" aria-selected={tab === "email"} onClick={() => setTab("email")}>
                  Follow-up email
                </button>
                <button className={styles.modalTab} data-active={tab === "transcript"} role="tab" aria-selected={tab === "transcript"} onClick={() => setTab("transcript")}>
                  Transcript
                </button>
              </div>
              <button ref={closeBtnRef} className={styles.modalCloseBtn} onClick={onClose} aria-label="Close">
                ✕
              </button>
            </div>
          </div>

          <div className={styles.modalBody}>
            {note.aiStatus !== "done" ? (
              <div className={styles.modalStatusRow}>
                {note.aiStatus === "failed"
                  ? `AI processing failed: ${note.aiError ?? "unknown error"}`
                  : note.aiStatus === "skipped"
                    ? `Skipped: ${note.aiError ?? "no reason given"}`
                    : "This call hasn't been processed by the AI yet."}
              </div>
            ) : tab === "summary" ? (
              <div className={styles.aiDetailGrid}>
                <div>
                  <div className={styles.aiDetailLabel}>Summary</div>
                  <p className={styles.aiDetailText}>{note.aiSummary}</p>
                </div>
                <div className={styles.aiDetailRow}>
                  <div>
                    <div className={styles.aiDetailLabel}>Caller intent</div>
                    <p className={styles.aiDetailText}>{note.aiCallerIntent || "—"}</p>
                  </div>
                  <div>
                    <div className={styles.aiDetailLabel}>Category</div>
                    <p className={styles.aiDetailText}>{note.aiCategory || "—"}</p>
                  </div>
                  <div>
                    <div className={styles.aiDetailLabel}>Urgency</div>
                    <p className={styles.aiDetailText}>{note.aiUrgency || "—"}</p>
                  </div>
                  <div>
                    <div className={styles.aiDetailLabel}>Sentiment</div>
                    <p className={styles.aiDetailText}>{note.aiSentiment || "—"}</p>
                  </div>
                </div>
                <div>
                  <div className={styles.aiDetailLabel}>Action items</div>
                  {note.aiActionItems.length ? (
                    <ul className={styles.actionChecklist}>
                      {note.aiActionItems.map((a, i) => (
                        <li key={i} className={styles.actionItem}>
                          <input type="checkbox" />
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.aiDetailText}>No action items.</p>
                  )}
                </div>
                <div className={styles.aiDetailRow}>
                  <div>
                    <div className={styles.aiDetailLabel}>Model</div>
                    <p className={styles.aiDetailText}>{note.aiModel || "—"}</p>
                  </div>
                  <div>
                    <div className={styles.aiDetailLabel}>Audio length</div>
                    <p className={styles.aiDetailText}>
                      {note.aiAudioSeconds ? `${Math.round(note.aiAudioSeconds)}s` : "—"}
                    </p>
                  </div>
                </div>
                {note.recordingUrl ? (
                  <div>
                    <div className={styles.aiDetailLabel}>Recording</div>
                    <audio className={styles.audioPlayer} controls preload="none" src={note.recordingUrl} />
                  </div>
                ) : null}
                <button type="button" className={styles.csvDownloadBtn} onClick={copyAsNote}>
                  {copied ? "Copied!" : "Copy as note"}
                </button>
              </div>
            ) : tab === "email" ? (
              <div className={styles.aiDetailGrid}>
                {note.aiFollowUpEmail ? (
                  <>
                    <pre className={styles.aiEmailBlock}>{note.aiFollowUpEmail}</pre>
                    <button type="button" className={styles.csvDownloadBtn} onClick={copyEmail}>
                      Copy email
                    </button>
                  </>
                ) : (
                  <p className={styles.aiDetailText}>No follow-up needed for this call.</p>
                )}
              </div>
            ) : (
              <div className={styles.transcriptBlock}>
                {turns.length ? (
                  turns.map((t, i) => (
                    <div key={i} className={styles.transcriptTurn} data-speaker={t.speaker}>
                      <span className={styles.transcriptSpeaker}>{t.speaker === "staff" ? note.agentName || "Staff" : "Caller"}</span>
                      <span>{t.text}</span>
                    </div>
                  ))
                ) : (
                  <p className={styles.aiDetailText}>No transcript available.</p>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
