import type { SessionRecord } from "@/lib/schemas";

/**
 * The fields written to an exported session file (Requirement 11.3).
 * user_id is deliberately excluded: it is an internal identifier, not part of
 * the user's results.
 */
export type ExportableSession = Pick<
  SessionRecord,
  "id" | "created_at" | "answers" | "narrative" | "recommendations"
>;

/** File name for an exported session, e.g. "lapres-session-<id>.json". */
export function sessionExportFilename(id: string): string {
  // Session ids are UUIDs; anything else is reduced to filename-safe chars.
  return `lapres-session-${id.replace(/[^a-zA-Z0-9-]/g, "")}.json`;
}

/**
 * Serialises a session to pretty-printed JSON containing exactly the exported
 * fields. Throws if any required field is missing, so incomplete session data
 * is never exported.
 */
export function serializeSession(session: ExportableSession): string {
  const { id, created_at, answers, narrative, recommendations } = session;
  if (!id || !created_at || !answers || !narrative || !recommendations) {
    throw new Error("Cannot export an incomplete session.");
  }
  return JSON.stringify(
    { id, created_at, answers, narrative, recommendations },
    null,
    2
  );
}

/**
 * Triggers a browser download of the session as a .json file.
 * Browser-only: call it from an event handler in a Client Component.
 */
export function downloadSessionJSON(session: ExportableSession): void {
  const json = serializeSession(session);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = sessionExportFilename(session.id);
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Revoke after the click has been processed; revoking synchronously can
  // cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
