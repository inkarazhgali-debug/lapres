/** The fields of a Supabase/PostgREST error that are safe to log. */
interface SupabaseErrorLike {
  code?: unknown;
  message?: unknown;
}

const MAX_MESSAGE_LENGTH = 300;

/**
 * Logs a Supabase error server-side for diagnosis.
 *
 * Only the operation name, error code and (truncated) message are logged.
 * `details` and `hint` are deliberately omitted because PostgREST can put row
 * values there, and no tokens, cookies or user identifiers are ever passed in.
 */
export function logSupabaseError(operation: string, error: SupabaseErrorLike): void {
  const code = typeof error.code === "string" && error.code ? error.code : "unknown";
  const message =
    typeof error.message === "string" ? error.message.slice(0, MAX_MESSAGE_LENGTH) : "unknown";
  console.error(`[supabase] ${operation} failed`, { code, message });
}
