"use client";

import { useId, useState } from "react";
import { Download } from "lucide-react";

import { downloadSessionJSON, type ExportableSession } from "@/lib/export";

interface ExportJsonButtonProps {
  /** The saved session to export, or null while it isn't available. */
  session: ExportableSession | null;
  /** Shown under the disabled button explaining why export is unavailable. */
  unavailableReason?: string;
}

/**
 * "Export JSON" button (Requirement 11). Disabled, with an explanation, until
 * a complete saved session is provided.
 */
export default function ExportJsonButton({
  session,
  unavailableReason,
}: ExportJsonButtonProps) {
  const noteId = useId();
  const [failed, setFailed] = useState(false);
  const disabled = session === null;
  const note = disabled
    ? unavailableReason
    : failed
      ? "We couldn't create the file. Please try again."
      : undefined;

  function handleClick() {
    if (!session) return;
    try {
      downloadSessionJSON(session);
      setFailed(false);
    } catch (err) {
      console.error("Export failed:", err);
      setFailed(true);
    }
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled}
        aria-describedby={note ? noteId : undefined}
        className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download aria-hidden="true" className="h-4 w-4" />
        Export JSON
      </button>
      {note && (
        <p id={noteId} role={failed ? "alert" : undefined} className="text-center text-xs text-ink/70">
          {note}
        </p>
      )}
    </div>
  );
}
