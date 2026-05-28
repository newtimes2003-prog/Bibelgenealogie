import { createBrowserClient } from "@supabase/ssr"
import type { Database } from "@/types/database.types"

/**
 * Browser-side Supabase client.
 * FOR AUTH STATE ONLY – no direct database queries from the browser.
 * All data access must go through Next.js API routes (app/api/...).
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  )
}
