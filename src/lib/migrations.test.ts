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
