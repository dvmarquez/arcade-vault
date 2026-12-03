import { connection } from "next/server";

import { getSupabaseEnv } from "@/lib/supabase/env";

type HealthResponse = { status: "ok" } | { status: "error" };

const TIMEOUT_MS = 5000;

export async function GET() {
  // With Cache Components a GET handler can be prerendered; wait for the
  // request so every call checks Supabase live.
  await connection();

  try {
    const { url, publishableKey } = getSupabaseEnv();

    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      throw new Error(`Supabase Auth health respondió ${res.status}`);
    }

    return Response.json({ status: "ok" } satisfies HealthResponse);
  } catch (error) {
    // Details stay in the server log; the public response says nothing more.
    console.error("[api/health]", error);
    return Response.json({ status: "error" } satisfies HealthResponse, {
      status: 503,
    });
  }
}
