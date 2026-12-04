"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw, Sparkles } from "lucide-react";

import FleurMark from "@/components/brand/FleurMark";
import FormattedText from "@/components/ask/FormattedText";
import { ASK_DAILY_LIMIT, MAX_MESSAGE_CHARS } from "@/lib/ask";
import { readUIMessageTextDeltas } from "@/lib/recommendation-stream";
import { cn } from "@/lib/utils";

type Message = { role: "user" | "assistant"; content: string };

interface AskChatProps {
  /** Messages left today, or null if usage couldn't be read. */
  initialRemaining: number | null;
  university: { name: string; country: string } | null;
  /** A catalogue opportunity being asked about (context is loaded server-side). */
  opportunity?: { slug: string; name: string } | null;
  starters: string[];
}

type ChatError = { message: string; retry: boolean };

const ERRORS: Record<string, ChatError> = {
  daily_limit: { message: "You've used today's 20 messages. Ask resets at midnight UTC, and everything else in L'Après is still here for you.", retry: false },
  unauthorized: { message: "Your session has ended. Please sign in again to keep chatting.", retry: false },
  usage_unavailable: { message: "Ask isn't available just yet. Please try again a little later.", retry: true },
  upstream_rate_limit: { message: "Ask is a little busy right now. Let's try again in a minute.", retry: true },
  upstream_timeout: { message: "That took longer than expected. Let's try again.", retry: true },
  interrupted: { message: "The reply was interrupted partway. You can try again.", retry: true },
  default: { message: "Something didn't work just now. Your conversation is still here, so let's try again.", retry: true },
};

/** The Ask conversation. Messages live only in this page; nothing is stored. */
export default function AskChat({ initialRemaining, university, opportunity = null, starters }: AskChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ChatError | null>(null);
  const [remaining, setRemaining] = useState<number | null>(initialRemaining);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const outOfMessages = remaining === 0;

  async function send(history: Message[]) {
    setSending(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    let reply = "";

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          ...((university || opportunity) && {
            context: { ...(university && { university }), ...(opportunity && { opportunity: opportunity.slug }) },
          }),
        }),
        signal: controller.signal,
      });

      const left = res.headers.get("X-Ask-Remaining");
      if (left !== null && /^\d+$/.test(left)) setRemaining(Number(left));

      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { reason?: string; remaining?: number };
        if (typeof body.remaining === "number") setRemaining(body.remaining);
        if (body.reason === "daily_limit") setRemaining(0);
        const reason = res.status === 401 ? "unauthorized" : body.reason ?? "default";
        setError(ERRORS[reason] ?? ERRORS.default);
        return;
      }

      setMessages([...history, { role: "assistant", content: "" }]);
      await readUIMessageTextDeltas(res.body, (delta) => {
        reply += delta;
        setMessages([...history, { role: "assistant", content: reply }]);
      });
      if (!reply.trim()) throw new Error("empty reply");
    } catch {
      if (controller.signal.aborted) return;
      // Keep the student's message; drop any partial reply so retry is clean.
      setMessages(history);
      setError(reply ? ERRORS.interrupted : ERRORS.default);
    } finally {
      setSending(false);
    }
  }

  function submit(text: string) {
    const content = text.trim().slice(0, MAX_MESSAGE_CHARS);
    if (!content || sending || outOfMessages) return;
    const history: Message[] = [...messages, { role: "user", content }];
    setMessages(history);
    setInput("");
    void send(history);
  }

  function retry() {
    if (messages[messages.length - 1]?.role === "user") void send(messages);
  }

  function newConversation() {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setSending(false);
    setInput("");
  }

  return (
    <div className="flex min-h-[calc(100vh-12rem)] flex-col">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink/70">
        <p role="status" aria-live="polite">
          {remaining === null
            ? "Message allowance unavailable"
            : `${remaining} of ${ASK_DAILY_LIMIT} messages left today · resets at midnight UTC`}
        </p>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={newConversation}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-white px-3 py-1.5 font-medium text-ink hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            New conversation
          </button>
        )}
      </div>

      <div aria-live="polite" className="flex-1 space-y-4">
        {messages.length === 0 ? (
          <section className="rounded-2xl border border-gold/40 bg-white/80 px-6 py-8 text-center shadow-sm backdrop-blur-sm">
            <div className="mx-auto mb-3 flex justify-center opacity-90">
              <FleurMark size={48} />
            </div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              {opportunity ? `Questions about ${opportunity.name}?` : university ? `Curious about ${university.name}?` : "What's on your mind?"}
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-ink/80">
              Ask anything about subjects, universities, countries or your next steps. There are no silly questions, and you don&apos;t need to have it all worked out.
            </p>
            <ul className="mt-6 grid gap-2 text-left sm:grid-cols-2">
              {starters.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => submit(s)}
                    disabled={outOfMessages}
                    className="flex h-full w-full items-start gap-2 rounded-lg border border-border bg-cream/70 px-4 py-3 text-sm text-ink transition-colors hover:border-gold hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-royal px-4 py-2.5 text-sm text-white shadow-sm">
                  {m.content}
                </p>
              </div>
            ) : (
              <div key={i} className="flex gap-3">
                <div className="mt-1 hidden shrink-0 sm:block"><FleurMark size={24} /></div>
                <div className="min-w-0 max-w-[90%] break-words rounded-2xl rounded-tl-sm border border-gold/30 border-l-4 border-l-gold bg-white/90 px-4 py-3 text-sm leading-relaxed text-ink/90 shadow-sm">
                  {m.content ? <FormattedText text={m.content} /> : <TypingDots />}
                </div>
              </div>
            )
          )
        )}

        {sending && messages[messages.length - 1]?.role === "user" && (
          <div className="flex gap-3">
            <div className="mt-1 hidden shrink-0 sm:block"><FleurMark size={24} /></div>
            <div className="rounded-2xl rounded-tl-sm border border-gold/30 border-l-4 border-l-gold bg-white/90 px-4 py-3 shadow-sm">
              <TypingDots />
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-border border-l-4 border-l-royal bg-white/90 px-4 py-3 text-sm text-ink/85">
            <p>{error.message}</p>
            {error.retry && messages[messages.length - 1]?.role === "user" && !outOfMessages && (
              <button
                type="button"
                onClick={retry}
                className="mt-2 rounded-md bg-royal px-4 py-1.5 text-sm font-medium text-white hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
              >
                Try again
              </button>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="sticky bottom-0 mt-6 rounded-2xl border border-border bg-white/95 p-2 shadow-md backdrop-blur-sm"
      >
        <label htmlFor="ask-input" className="sr-only">Your question</label>
        <div className="flex items-end gap-2">
          <textarea
            id="ask-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(input);
              }
            }}
            rows={2}
            maxLength={MAX_MESSAGE_CHARS}
            disabled={outOfMessages}
            placeholder={outOfMessages ? "You've reached today's limit. See you tomorrow." : "Ask about a subject, a university or your next step…"}
            className="min-h-[2.75rem] flex-1 resize-none rounded-xl bg-transparent px-3 py-2 text-sm text-ink placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={sending || outOfMessages || !input.trim()}
            className={cn(
              "mb-1 mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-royal text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
            )}
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="px-3 pb-1 pt-1 text-[11px] text-ink/60">
          Ask gives general guidance and can be wrong. Check fees, requirements and deadlines on official university websites.
        </p>
      </form>
    </div>
  );
}

function TypingDots() {
  return (
    <span role="status" className="inline-flex items-center gap-1 py-1" aria-label="Thinking">
      {[0, 150, 300].map((d) => (
        <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  );
}
