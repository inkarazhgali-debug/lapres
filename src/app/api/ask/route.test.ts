// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readUIMessageTextDeltas } from "@/lib/recommendation-stream";

const mockStreamText = vi.fn();
vi.mock("ai", async () => {
  const actual = await vi.importActual<typeof import("ai")>("ai");
  return { ...actual, streamText: mockStreamText };
});
vi.mock("@ai-sdk/groq", () => ({ createGroq: () => (modelId: string) => ({ provider: "groq", modelId }) }));

const resolveCalls: string[][] = [];
vi.mock("@/lib/institutions/resolve", () => ({
  resolveInstitution: async (name: string, country: string) => {
    resolveCalls.push([name, country]);
    return { name, officialWebsite: "https://www.kuleuven.be/", location: "Leuven", foundedYear: 1425, summary: null, description: "university in Belgium" };
  },
}));

type Result = { data: unknown; error: unknown };
let user: { id: string } | null;
let rpcResult: Result;
const rpcCalls: string[] = [];
const tables: Record<string, Result> = {};

function query(table: string) {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit"]) b[m] = () => b;
  b.maybeSingle = async () => tables[table];
  b.then = (resolve: (r: Result) => unknown) => Promise.resolve(tables[table]).then(resolve);
  return b;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    rpc: async (fn: string) => {
      rpcCalls.push(fn);
      return rpcResult;
    },
    from: (t: string) => query(t),
  }),
}));

const ANSWERS = {
  educationLevel: "Bachelor's", fieldOfStudy: "Bioengineering", currentCountry: "Kenya", graduationYear: 2026,
  spheresOfInterest: ["Sciences"], dreamJob: "Tissue engineer", budgetTier: "$10–20k",
  languageSkills: [], preferredRegions: ["Europe"], mustHaves: "", dealBreakers: "",
};

function textStream(text: string) {
  return new ReadableStream({
    start(c) {
      c.enqueue({ type: "start" });
      c.enqueue({ type: "text-start", id: "t" });
      for (let i = 0; i < text.length; i += 10) c.enqueue({ type: "text-delta", id: "t", text: text.slice(i, i + 10) });
      c.enqueue({ type: "text-end", id: "t" });
      c.close();
    },
  });
}

async function post(body: unknown) {
  const { POST } = await import("./route");
  return POST(new Request("http://localhost/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }));
}

const HELLO = { messages: [{ role: "user", content: "SECRET-QUESTION what should I study?" }] };
let errorSpy: ReturnType<typeof vi.spyOn>;
const savedKey = process.env.GROQ_API_KEY;

beforeEach(() => {
  vi.clearAllMocks();
  user = { id: "user-1" };
  rpcResult = { data: [{ allowed: true, used: 3, remaining: 17 }], error: null };
  rpcCalls.length = 0;
  resolveCalls.length = 0;
  tables.profiles = { data: { answers: ANSWERS }, error: null };
  tables.saved_items = { data: [{ snapshot: { sessionId: "11111111-1111-4111-8111-111111111111", index: 0, recommendation: { country: "Belgium", institution: "KU Leuven", program: "Bioscience Engineering", rationale: "r", annualCost: "x" } } }], error: null };
  tables.sessions = { data: { recommendations: [{ country: "Switzerland", institution: "ETH Zurich", program: "MSc Biotechnology", rationale: "Lab access", annualCost: "x" }] }, error: null };
  process.env.GROQ_API_KEY = "gsk_test0000ONLYFORTESTS0000";
  mockStreamText.mockReturnValue({ stream: textStream("Here are a few ways to think about it.") });
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  if (savedKey === undefined) delete process.env.GROQ_API_KEY;
  else process.env.GROQ_API_KEY = savedKey;
  errorSpy.mockRestore();
});

describe("POST /api/ask", () => {
  it("streams a Groq reply with the student's context and remaining allowance", async () => {
    const res = await post(HELLO);
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Ask-Remaining")).toBe("17");
    let text = "";
    await readUIMessageTextDeltas(res.body!, (d) => (text += d));
    expect(text).toBe("Here are a few ways to think about it.");

    expect(rpcCalls).toEqual(["consume_assistant_message"]);
    const call = mockStreamText.mock.calls[0][0] as { system: string; messages: unknown[]; model: { provider: string; modelId: string }; maxRetries: number; onError: unknown };
    expect(call.model).toEqual({ provider: "groq", modelId: "openai/gpt-oss-120b" });
    expect(call.maxRetries).toBe(0);
    expect(typeof call.onError).toBe("function");
    expect(call.system).toContain("Bioengineering");
    expect(call.system).toContain("KU Leuven (Belgium): Bioscience Engineering");
    expect(call.system).toContain("ETH Zurich (Switzerland)");
    expect(call.messages).toEqual(HELLO.messages);
  });

  it("adds a university being explored, resolved server-side", async () => {
    await post({ ...HELLO, context: { university: { name: "KU Leuven", country: "Belgium" } } });
    expect(resolveCalls).toEqual([["KU Leuven", "Belgium"]]);
    const { system } = mockStreamText.mock.calls[0][0] as { system: string };
    expect(system).toContain("University they are exploring now: KU Leuven (Belgium)");
    expect(system).toContain("Official website: https://www.kuleuven.be/");
  });

  it("loads opportunity context from the catalogue, marking unverified facts", async () => {
    await post({ ...HELLO, context: { opportunity: "chevening-scholarships" } });
    const { system } = mockStreamText.mock.calls[0][0] as { system: string };
    expect(system).toContain("Opportunity they are asking about: Chevening Scholarships (id: chevening-scholarships)");
    expect(system).toContain("Official source (verified reachable on 2026-12-04): https://www.chevening.org/scholarships/");
    expect(system).toContain("Funding (summary, NOT verified)");
    expect(system).toContain("Application dates: NOT confirmed");
    expect(system).toContain("never guarantee eligibility");
    expect(rpcCalls).toEqual(["consume_assistant_message"]); // daily limit still applies
  });

  it("ignores unknown opportunity slugs", async () => {
    await post({ ...HELLO, context: { opportunity: "made-up-grant" } });
    const { system } = mockStreamText.mock.calls[0][0] as { system: string };
    expect(system).not.toContain("Opportunity they are asking about");
  });

  it("ignores a university in an unknown country", async () => {
    await post({ ...HELLO, context: { university: { name: "X", country: "Atlantis" } } });
    expect(resolveCalls).toEqual([]);
  });

  it("refuses when signed out, without using any allowance", async () => {
    user = null;
    const res = await post(HELLO);
    expect(res.status).toBe(401);
    expect(rpcCalls).toEqual([]);
    expect(mockStreamText).not.toHaveBeenCalled();
  });

  it("rejects invalid requests before anything else", async () => {
    for (const body of ["{bad", { messages: [] }, { messages: [{ role: "assistant", content: "hi" }] }]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(rpcCalls).toEqual([]);
  });

  it("returns 429 with zero remaining once today's 20 messages are used, without calling Groq", async () => {
    rpcResult = { data: [{ allowed: false, used: 20, remaining: 0 }], error: null };
    const res = await post(HELLO);
    expect(res.status).toBe(429);
    await expect(res.json()).resolves.toEqual({ error: "daily limit reached", reason: "daily_limit", remaining: 0, limit: 20 });
    expect(mockStreamText).not.toHaveBeenCalled();
  });

  it("fails closed when the usage limit can't be checked", async () => {
    rpcResult = { data: null, error: { code: "42883", message: "function consume_assistant_message() does not exist" } };
    const res = await post(HELLO);
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({ reason: "usage_unavailable" });
    expect(mockStreamText).not.toHaveBeenCalled();
  });

  it("reports not_configured without using allowance when GROQ_API_KEY is missing", async () => {
    delete process.env.GROQ_API_KEY;
    const res = await post(HELLO);
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toMatchObject({ reason: "not_configured" });
    expect(rpcCalls).toEqual([]);
  });

  it("maps Groq rate limits to a reason and never logs the student's message", async () => {
    mockStreamText.mockReturnValue({
      stream: new ReadableStream({
        start(c) {
          c.enqueue({ type: "error", error: Object.assign(new Error("Rate limit reached on tokens per minute"), { name: "AI_APICallError", statusCode: 429 }) });
          c.close();
        },
      }),
    });
    const res = await post(HELLO);
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toMatchObject({ reason: "upstream_rate_limit", remaining: 17 });
    const logged = JSON.stringify(errorSpy.mock.calls);
    expect(logged).toContain("[ask] generation failed");
    expect(logged).not.toContain("SECRET-QUESTION");
    expect(logged).not.toContain("Tissue engineer");
  });

  it("still answers when context can't be loaded", async () => {
    tables.profiles = { data: null, error: { code: "42501", message: "permission denied" } };
    tables.sessions = { data: null, error: { code: "42501", message: "permission denied" } };
    const res = await post(HELLO);
    expect(res.status).toBe(200);
    const { system } = mockStreamText.mock.calls[0][0] as { system: string };
    expect(system).not.toContain("Questionnaire answers");
  });
});
