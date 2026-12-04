import { z } from "zod";

// ─────────────────────────────────────────────
// Result schema (the JSON envelope the model is asked to produce)
// ─────────────────────────────────────────────

const recommendationItemSchema = z.object({
  country: z.string().min(1),
  institution: z.string().min(1),
  program: z.string().min(1),
  rationale: z.string().min(1),
  // Models occasionally emit a bare number for cost; normalise to a string.
  annualCost: z
    .union([z.string().min(1), z.number()])
    .transform((value) => String(value)),
});

export const recommendationResultSchema = z.object({
  narrative: z.string().trim().min(1),
  recommendations: z.array(recommendationItemSchema).min(1),
});

export type RecommendationResult = z.infer<typeof recommendationResultSchema>;

export type ParseResult =
  | { ok: true; value: RecommendationResult }
  | { ok: false; error: string };

// ─────────────────────────────────────────────
// JSON helpers
// ─────────────────────────────────────────────

/** Removes a leading ```json fence and a trailing ``` fence, if present. */
export function stripCodeFences(raw: string): string {
  return raw
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();
}

/**
 * Extracts the (possibly still incomplete) value of the top-level
 * "narrative" string from partially streamed JSON text.
 *
 * Decodes JSON string escapes, stops at the closing quote, and ignores a
 * trailing incomplete escape sequence so the UI never shows half an escape.
 * Returns "" until the narrative key and its opening quote have arrived.
 */
export function extractPartialNarrative(raw: string): string {
  const text = stripCodeFences(raw);
  const key = /"narrative"\s*:\s*"/.exec(text);
  if (!key) return "";

  let i = key.index + key[0].length;
  let out = "";

  while (i < text.length) {
    const ch = text[i];

    if (ch === '"') return out;

    if (ch !== "\\") {
      out += ch;
      i += 1;
      continue;
    }

    const next = text[i + 1];
    if (next === undefined) return out; // dangling backslash

    switch (next) {
      case "n":
        out += "\n";
        break;
      case "t":
        out += "\t";
        break;
      case "r":
        out += "\r";
        break;
      case "b":
        out += "\b";
        break;
      case "f":
        out += "\f";
        break;
      case "u": {
        const hex = text.slice(i + 2, i + 6);
        if (hex.length < 4) return out; // incomplete \uXXXX
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) return out; // malformed escape
        out += String.fromCharCode(parseInt(hex, 16));
        i += 6;
        continue;
      }
      default:
        // '"', '\\', '/' and any unknown escape map to the literal character
        out += next;
    }
    i += 2;
  }

  return out;
}

/**
 * Parses and validates the complete model output.
 * Tolerates Markdown code fences and stray text around the JSON object.
 */
export function parseRecommendationResult(raw: string): ParseResult {
  const stripped = stripCodeFences(raw);
  const candidates = [stripped];

  const first = stripped.indexOf("{");
  const last = stripped.lastIndexOf("}");
  if (first !== -1 && last > first) {
    candidates.push(stripped.slice(first, last + 1));
  }

  for (const candidate of candidates) {
    try {
      const validated = recommendationResultSchema.safeParse(
        JSON.parse(candidate)
      );
      if (validated.success) {
        return { ok: true, value: validated.data };
      }
    } catch {
      // Not valid JSON; try the next candidate.
    }
  }

  return { ok: false, error: "The response was not valid recommendation JSON." };
}

// ─────────────────────────────────────────────
// UI-message SSE reader
// ─────────────────────────────────────────────

const EVENT_SEPARATOR = /\r?\n\r?\n/;

/**
 * Reads the AI SDK UI-message stream (Server-Sent Events) produced by
 * /api/recommend and forwards each `text-delta` payload to `onDelta`.
 *
 * Wire format: events separated by a blank line, each a `data: <json>` line.
 * `{"type":"text-delta","delta":"…"}` carries text, `{"type":"error",
 * "errorText":"…"}` signals an upstream failure, and `data: [DONE]` ends the
 * stream. All other chunk types are ignored. Throws on an error chunk or a
 * malformed event.
 */
export async function readUIMessageTextDeltas(
  body: ReadableStream<Uint8Array>,
  onDelta: (delta: string) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  /** Returns true when the terminal [DONE] marker was seen. */
  function handleEvent(rawEvent: string): boolean {
    const dataLines = rawEvent
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).replace(/^ /, ""));

    if (dataLines.length === 0) return false; // comment or keep-alive

    const payload = dataLines.join("\n");
    if (payload === "[DONE]") return true;

    let chunk: unknown;
    try {
      chunk = JSON.parse(payload);
    } catch {
      throw new Error("Malformed stream event.");
    }

    if (typeof chunk === "object" && chunk !== null) {
      const { type, delta, errorText } = chunk as {
        type?: unknown;
        delta?: unknown;
        errorText?: unknown;
      };

      if (type === "text-delta" && typeof delta === "string") {
        onDelta(delta);
      } else if (type === "error") {
        throw new Error(
          typeof errorText === "string" ? errorText : "Upstream stream error."
        );
      }
    }

    return false;
  }

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      while (true) {
        const match = EVENT_SEPARATOR.exec(buffer);
        if (!match) break;

        const rawEvent = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);

        if (handleEvent(rawEvent)) return;
      }
    }

    buffer += decoder.decode();
    if (buffer.trim().length > 0) {
      handleEvent(buffer);
    }
  } finally {
    // Stop the network read on early exit, [DONE], or error.
    reader.cancel().catch(() => {});
  }
}
