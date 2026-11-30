"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import styles from "./ai-call-notes.module.css";
import type { AiCallNote } from "@/lib/dashboard/types";
import { formatClock } from "@/lib/dashboard/format";
import { IconClipboard, IconClose, IconMail } from "./icons";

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
      `Call with ${note.aiCallerName ? `${note.aiCallerName} (${note.phoneNumber ?? "unknown number"})` : note.phoneNumber ?? "unknown number"} — ${shortDate(note.callTimestamp)} ${formatClock(note.callTimestamp)}`,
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
              <button ref={closeBtnRef} className={styles.closeBtn} onClick={onClose} aria-label="Close">
                <IconClose width={14} height={14} />
              </button>
            </div>
          </div>

          <div className={styles.modalBody}>
            {note.aiStatus !== "done" ? (
              <div className={styles.statusNotice}>
                {note.aiStatus === "failed"
                  ? `AI processing failed: ${note.aiError ?? "unknown error"}`
                  : note.aiStatus === "skipped"
                    ? `Skipped: ${note.aiError ?? "no reason given"}`
                    : "This call hasn't been processed by the AI yet."}
              </div>
            ) : tab === "summary" ? (
              <div className={styles.detailGrid}>
                <div>
                  <div className={styles.detailLabel}>Summary</div>
                  <p className={styles.detailText}>{note.aiSummary}</p>
                </div>
                <div className={styles.detailRow}>
                  <div>
                    <div className={styles.detailLabel}>Caller name</div>
                    <p className={styles.detailText}>{note.aiCallerName || "—"}</p>
                  </div>
                  <div>
                    <div className={styles.detailLabel}>Caller intent</div>
                    <p className={styles.detailText}>{note.aiCallerIntent || "—"}</p>
                  </div>
                  <div>
                    <div className={styles.detailLabel}>Category</div>
                    <p className={styles.detailText}>{note.aiCategory ? note.aiCategory.replace(/_/g, " ") : "—"}</p>
                  </div>
                  <div>
                    <div className={styles.detailLabel}>Urgency</div>
                    <p className={styles.detailText}>{note.aiUrgency || "—"}</p>
                  </div>
                  <div>
                    <div className={styles.detailLabel}>Sentiment</div>
                    <p className={styles.detailText}>{note.aiSentiment || "—"}</p>
                  </div>
                </div>
                <div>
                  <div className={styles.detailLabel}>Action items</div>
                  {note.aiActionItems.length ? (
                    <ul className={styles.checklist}>
                      {note.aiActionItems.map((a, i) => (
                        <li key={i} className={styles.checklistItem}>
                          <input type="checkbox" />
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.detailText}>No action items.</p>
                  )}
                </div>
                <div className={styles.detailRow}>
                  <div>
                    <div className={styles.detailLabel}>Model</div>
                    <p className={styles.detailText}>{note.aiModel || "—"}</p>
                  </div>
                  <div>
                    <div className={styles.detailLabel}>Audio length</div>
                    <p className={styles.detailText}>
                      {note.aiAudioSeconds ? `${Math.round(note.aiAudioSeconds)}s` : "—"}
                    </p>
                  </div>
                </div>
                {note.recordingUrl ? (
                  <div>
                    <div className={styles.detailLabel}>Recording</div>
                    <audio className={styles.audioPlayer} controls preload="none" src={note.recordingUrl} />
                  </div>
                ) : null}
                <button type="button" className={styles.actionBtn} onClick={copyAsNote}>
                  <IconClipboard width={14} height={14} />
                  {copied ? "Copied!" : "Copy as note"}
                </button>
              </div>
            ) : tab === "email" ? (
              <div className={styles.detailGrid}>
                {note.aiFollowUpEmail ? (
                  <>
                    <pre className={styles.emailCard}>{note.aiFollowUpEmail}</pre>
                    <button type="button" className={styles.actionBtn} onClick={copyEmail}>
                      <IconMail width={14} height={14} />
                      Copy email
                    </button>
                  </>
                ) : (
                  <p className={styles.detailText}>No follow-up needed for this call.</p>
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
                ) : note.transcript ? (
                  <p className={styles.detailText} style={{ whiteSpace: "pre-wrap" }}>
                    {note.transcript}
                  </p>
                ) : (
                  <p className={styles.detailText}>No transcript available.</p>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
