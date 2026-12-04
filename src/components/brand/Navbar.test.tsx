import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

let pathname = "/explore";
let user: { id: string } | null = null;

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getUser: async () => ({ data: { user } }), signOut: async () => ({ error: null }) } }),
}));

import Navbar from "./Navbar";

afterEach(() => {
  cleanup();
  pathname = "/explore";
  user = null;
});

describe("Navbar", () => {
  it("links the sections that work and marks unfinished ones as coming soon", async () => {
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Discover" }).getAttribute("href")).toBe("/questionnaire");
    expect(screen.getByRole("link", { name: "Explore" }).getAttribute("href")).toBe("/explore");
    expect(screen.getByRole("link", { name: "My Journey" }).getAttribute("href")).toBe("/dashboard");
    expect(screen.getByRole("link", { name: "Ask" }).getAttribute("href")).toBe("/ask");
    // Not built yet: visible but not a link, so nothing pretends to work.
    expect(screen.queryByRole("link", { name: /Opportunities/ })).toBeNull();
    expect(screen.getByText("Opportunities").closest("[aria-disabled]")).toBeTruthy();
    expect(screen.getAllByText("Soon")).toHaveLength(1);
  });

  it("marks the current section", () => {
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Explore" }).getAttribute("aria-current")).toBe("page");
  });

  it("offers Sign in to visitors and Sign out to signed-in students", async () => {
    render(<Navbar />);
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
    cleanup();
    user = { id: "u1" };
    render(<Navbar />);
    expect(await screen.findByRole("button", { name: "Sign out" })).toBeTruthy();
  });

  it("shows only the brand on the sign-in page", () => {
    pathname = "/auth";
    render(<Navbar />);
    expect(screen.queryByRole("link", { name: "Explore" })).toBeNull();
  });
});
