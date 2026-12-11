import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Public values: the anon (or publishable) key is safe in the browser because
// row level security decides what each user can read and write.
// Never put the service role key in a NEXT_PUBLIC_ variable.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** Browser Supabase client, created on first use so the build works without env vars. */
export function supabase(): SupabaseClient {
  if (!supabaseConfigured) throw new Error("Supabase is not configured. Fill in .env.local (see .env.example).");
  if (!client) {
    client = createClient(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}
