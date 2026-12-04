"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import type { AllAnswers } from "@/lib/schemas";
import {
  extractPartialNarrative,
  parseRecommendationResult,
  readUIMessageTextDeltas,
  type RecommendationResult,
} from "@/lib/recommendation-stream";

export type StreamStatus = "idle" | "streaming" | "done" | "error";

export type StreamErrorKind =
  | "invalid-answers"
  | "unauthorized"
  | "unavailable"
  | "unreadable";

export interface StreamError {
  kind: StreamErrorKind;
  message: string;
  /** Short diagnostic code from the server (e.g. "upstream_quota"), if any. */
  reason?: string;
}

/** Reads the server's secret-free reason code from an error response. */
async function readReason(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { reason?: unknown };
    return typeof body.reason === "string" && /^[a-z_]{1,40}$/.test(body.reason)
      ? body.reason
      : undefined;
  } catch {
    return undefined;
  }
}

function unavailableWith(reason: string | undefined): StreamError {
  if (!reason) return ERRORS.unavailable;
  const hint =
    reason === "upstream_rate_limit" || reason === "upstream_timeout"
      ? "The service is busy. Please wait a moment and try again."
      : ERRORS.unavailable.message;
  return { ...ERRORS.unavailable, message: `${hint} (Error code: ${reason})`, reason };
}

const ERRORS: Record<StreamErrorKind, StreamError> = {
  "invalid-answers": {
    kind: "invalid-answers",
    message:
      "Your answers look incomplete. Please refine them and try again.",
  },
  unauthorized: {
    kind: "unauthorized",
    message: "Your session has expired. Please sign in again.",
  },
  unavailable: {
    kind: "unavailable",
    message:
      "The recommendation service is unavailable right now. Please try again.",
  },
  unreadable: {
    kind: "unreadable",
    message: "We couldn't read the response. Please try again.",
  },
};

/**
 * Streams recommendations from POST /api/recommend.
 *
 * Consumes the AI SDK UI-message SSE stream, exposes the narrative as it
 * arrives, and returns the validated result once the stream completes.
 * At most one request is in flight at a time; a second call to `start`
 * while one is running returns null without sending anything.
 */
export function useRecommendationStream() {
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [rawText, setRawText] = useState("");
  const [result, setResult] = useState<RecommendationResult | null>(null);
  const [error, setError] = useState<StreamError | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  /**
   * Runs one generation. Resolves with the validated result on success and
   * with null on failure, abort, or when another run is already in flight.
   */
  const start = useCallback(
    async (answers: AllAnswers): Promise<RecommendationResult | null> => {
      if (inFlightRef.current) return null;
      inFlightRef.current = true;

      const controller = new AbortController();
      abortRef.current = controller;

      setStatus("streaming");
      setRawText("");
      setResult(null);
      setError(null);

      let text = "";

      try {
        const response = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(answers),
          signal: controller.signal,
        });

        if (!response.ok) {
          setError(
            response.status === 400
              ? ERRORS["invalid-answers"]
              : response.status === 401
                ? ERRORS.unauthorized
                : unavailableWith(await readReason(response))
          );
          setStatus("error");
          return null;
        }

        if (!response.body) {
          setError(ERRORS.unavailable);
          setStatus("error");
          return null;
        }

        await readUIMessageTextDeltas(response.body, (delta) => {
          text += delta;
          setRawText(text);
        });

        const parsed = parseRecommendationResult(text);
        if (!parsed.ok) {
          setError(ERRORS.unreadable);
          setStatus("error");
          return null;
        }

        setResult(parsed.value);
        setStatus("done");
        return parsed.value;
      } catch {
        if (controller.signal.aborted) {
          setStatus("idle");
          return null;
        }
        setError(ERRORS.unavailable);
        setStatus("error");
        return null;
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        inFlightRef.current = false;
      }
    },
    []
  );

  /** Cancels the in-flight request, if any. */
  const abort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const narrative = useMemo(
    () => (result ? result.narrative : extractPartialNarrative(rawText)),
    [result, rawText]
  );

  return { status, narrative, result, error, start, abort };
}
