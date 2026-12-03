import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * / — sends signed-in users to their dashboard and everyone else to sign in.
 */
export default async function Home() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  redirect(user ? "/dashboard" : "/auth");
}
