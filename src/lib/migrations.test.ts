// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const sql = fs.readFileSync(path.resolve(__dirname, "../../supabase/migrations/003_saved_items.sql"), "utf8");
const code = sql.replace(/--.*$/gm, "");

describe("003_saved_items.sql", () => {
  it("enables RLS and limits every operation to the owner", () => {
    expect(code).toMatch(/ALTER TABLE public\.saved_items ENABLE ROW LEVEL SECURITY/);
    expect(code).toMatch(/FOR SELECT\s+USING \(auth\.uid\(\) = user_id\)/);
    expect(code).toMatch(/FOR INSERT\s+WITH CHECK \(auth\.uid\(\) = user_id\)/);
    expect(code).toMatch(/FOR DELETE\s+USING \(auth\.uid\(\) = user_id\)/);
  });

  it("grants signed-in users exactly what the app uses, and nothing to anon", () => {
    expect(code).toMatch(/GRANT SELECT, INSERT, DELETE ON TABLE public\.saved_items TO authenticated;/);
    expect(code).not.toMatch(/\banon\b/);
    expect(code).not.toMatch(/GRANT[^;]*UPDATE/);
  });

  it("prevents duplicate saves", () => {
    expect(code).toMatch(/UNIQUE \(user_id, kind, ref\)/);
  });
});

const usageSql = fs
  .readFileSync(path.resolve(__dirname, "../../supabase/migrations/004_assistant_usage.sql"), "utf8")
  .replace(/--.*$/gm, "");

describe("004_assistant_usage.sql", () => {
  it("stores only a count per user per day, with RLS and owner-only reads", () => {
    expect(usageSql).toMatch(/PRIMARY KEY \(user_id, day\)/);
    expect(usageSql).not.toMatch(/content|message_text|body/i);
    expect(usageSql).toMatch(/ALTER TABLE public\.assistant_usage ENABLE ROW LEVEL SECURITY/);
    expect(usageSql).toMatch(/FOR SELECT\s+USING \(auth\.uid\(\) = user_id\)/);
  });

  it("gives students read-only table access, so they can't reset their own count", () => {
    expect(usageSql).toMatch(/GRANT SELECT ON TABLE public\.assistant_usage TO authenticated;/);
    expect(usageSql).not.toMatch(/GRANT[^;]*(INSERT|UPDATE|DELETE)[^;]*assistant_usage/);
    expect(usageSql).not.toMatch(/CREATE POLICY[^;]*FOR (INSERT|UPDATE|DELETE)/);
  });

  it("counts through one atomic function with a fixed limit of 20 and the caller's own id", () => {
    expect(usageSql).toMatch(/FUNCTION public\.consume_assistant_message\(\)/); // no limit parameter
    expect(usageSql).toMatch(/SECURITY DEFINER/);
    expect(usageSql).toMatch(/SET search_path = public/);
    expect(usageSql).toMatch(/daily_limit constant integer := 20;/);
    expect(usageSql).toMatch(/uid uuid := auth\.uid\(\);/);
    expect(usageSql).toMatch(/ON CONFLICT \(user_id, day\)\s+DO UPDATE SET messages = u\.messages \+ 1\s+WHERE u\.messages < daily_limit/);
    expect(usageSql).toMatch(/\(now\(\) AT TIME ZONE 'utc'\)::date/);
  });

  it("lets only signed-in users execute it", () => {
    expect(usageSql).toMatch(/REVOKE ALL ON FUNCTION public\.consume_assistant_message\(\) FROM PUBLIC;/);
    expect(usageSql).toMatch(/REVOKE ALL ON FUNCTION public\.consume_assistant_message\(\) FROM anon;/);
    expect(usageSql).toMatch(/GRANT EXECUTE ON FUNCTION public\.consume_assistant_message\(\) TO authenticated;/);
  });
});
