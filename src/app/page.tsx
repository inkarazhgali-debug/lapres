import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * / — signed-in users go to their dashboard (My Journey). Visitors land on
 * the public Explore area, where they can look around before signing up.
 */
export default async function Home() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  redirect(user ? "/dashboard" : "/explore");
}
