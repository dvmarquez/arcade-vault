import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

// Client without cookies or session: safe inside "use cache" scopes and for
// anonymous writes from Server Actions. Reads see only what RLS allows `anon`.
export function createPublicClient(): SupabaseClient<Database> {
  const { url, publishableKey } = getSupabaseEnv();
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
