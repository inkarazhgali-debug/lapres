import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import AskChat from "./AskChat";
import FormattedText, { toBlocks } from "./FormattedText";

function sse(text: string) {
  const events = [
    { type: "start" },
    { type: "text-start", id: "t" },
    ...text.match(/[\s\S]{1,8}/g)!.map((delta) => ({ type: "text-delta", id: "t", delta })),
    { type: "text-end", id: "t" },
    { type: "finish" },
  ];
  return events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("") + "data: [DONE]\n\n";
}

const fetchMock = vi.fn();
const requests: { messages: { role: string; content: string }[]; context?: unknown }[] = [];

function reply(text: string, remaining: number) {
  return new Response(sse(text), { status: 200, headers: { "Content-Type": "text/event-stream", "X-Ask-Remaining": String(remaining) } });
}

beforeEach(() => {
  requests.length = 0;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return fetchMock(url, init);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const STARTERS = ["I'm not sure what to study yet. Where could I start?"];

describe("AskChat", () => {
  it("shows a welcoming empty state, starters and today's allowance", () => {
    render(<AskChat initialRemaining={20} university={null} starters={STARTERS} />);
    expect(screen.getByRole("heading", { name: "What's on your mind?" })).toBeTruthy();
    expect(screen.getByText("20 of 20 messages left today · resets at midnight UTC")).toBeTruthy();
    expect(screen.getByRole("button", { name: STARTERS[0] })).toBeTruthy();
  });

  it("streams a formatted reply, keeps a multi-message conversation and updates the allowance", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(reply("Here are **two** ideas:\n- Biology\n- Data Science", 19));
    fetchMock.mockResolvedValueOnce(reply("Data Science mixes maths and coding.", 18));
    render(<AskChat initialRemaining={20} university={null} starters={STARTERS} />);

    await user.click(screen.getByRole("button", { name: STARTERS[0] }));
    expect(await screen.findByText("two")).toBeTruthy();
    expect(screen.getByText("two").tagName).toBe("STRONG");
    expect(screen.getByText("Data Science").tagName).toBe("LI");
    expect(screen.getByText("19 of 20 messages left today · resets at midnight UTC")).toBeTruthy();

    await user.type(screen.getByLabelText("Your question"), "Tell me more about Data Science{Enter}");
    expect(await screen.findByText("Data Science mixes maths and coding.")).toBeTruthy();
    expect(requests[1].messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(screen.getByText("18 of 20 messages left today · resets at midnight UTC")).toBeTruthy();
  });

  it("sends the university being explored as context", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(reply("It's known for research.", 19));
    render(<AskChat initialRemaining={20} university={{ name: "KU Leuven", country: "Belgium" }} starters={["Tell me about it"]} />);
    expect(screen.getByRole("heading", { name: "Curious about KU Leuven?" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Tell me about it" }));
    await screen.findByText("It's known for research.");
    expect(requests[0].context).toEqual({ university: { name: "KU Leuven", country: "Belgium" } });
  });

  it("explains the daily limit gently and disables sending", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ reason: "daily_limit", remaining: 0 }), { status: 429 }));
    render(<AskChat initialRemaining={1} university={null} starters={STARTERS} />);
    await user.type(screen.getByLabelText("Your question"), "One more question{Enter}");
    expect(await screen.findByText(/You've used today's 20 messages/)).toBeTruthy();
    expect(screen.getByText("0 of 20 messages left today · resets at midnight UTC")).toBeTruthy();
    expect((screen.getByLabelText("Your question") as HTMLTextAreaElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("keeps the question after a failure and retries it", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ reason: "upstream_rate_limit", remaining: 19 }), { status: 502 }));
    fetchMock.mockResolvedValueOnce(reply("Thanks for waiting.", 18));
    render(<AskChat initialRemaining={20} university={null} starters={STARTERS} />);
    await user.type(screen.getByLabelText("Your question"), "Which field suits me?{Enter}");
    expect(await screen.findByText("Ask is a little busy right now. Let's try again in a minute.")).toBeTruthy();
    expect(screen.getByText("Which field suits me?")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Thanks for waiting.")).toBeTruthy();
    expect(requests[1].messages).toEqual([{ role: "user", content: "Which field suits me?" }]);
  });

  it("starts a new conversation without restoring the allowance", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(reply("Hello there.", 19));
    render(<AskChat initialRemaining={20} university={null} starters={STARTERS} />);
    await user.click(screen.getByRole("button", { name: STARTERS[0] }));
    await screen.findByText("Hello there.");
    await user.click(screen.getByRole("button", { name: "New conversation" }));
    await waitFor(() => expect(screen.queryByText("Hello there.")).toBeNull());
    expect(screen.getByRole("heading", { name: "What's on your mind?" })).toBeTruthy();
    expect(screen.getByText("19 of 20 messages left today · resets at midnight UTC")).toBeTruthy();
  });
});

describe("FormattedText", () => {
  it("renders paragraphs, bullet and numbered lists, and bold, but never HTML", () => {
    expect(toBlocks("Intro\n\n- a\n- b\n1. one\n2. two").map((b) => b.kind)).toEqual(["p", "ul", "ol"]);
    const { container } = render(<FormattedText text={'<img src=x onerror="alert(1)"> **safe**'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(container.querySelector("strong")?.textContent).toBe("safe");
  });
});
