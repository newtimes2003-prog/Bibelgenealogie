import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database.types"

type TenantUserRow = Database["public"]["Tables"]["tenant_users"]["Row"]

/**
 * Holt den aktuell authentifizierten Supabase-Auth-User serverseitig.
 * Wirft kein Redirect – für Pages, die optional eingeloggt sein können.
 */
export async function getAuthUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

/**
 * Garantiert einen eingeloggten Tenant-User. Bei fehlender Session ->
 * Redirect nach /login. Bei fehlender tenant_users-Zeile -> Redirect nach
 * /onboarding (das später automatisch angelegt wird).
 *
 * Nur in Server Components, API-Routen oder Server Actions verwenden.
 */
export async function requireTenantUser(): Promise<{
  authUserId: string
  email: string | null
  tenant: TenantUserRow
}> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const { data: tenant, error } = await supabase
    .from("tenant_users")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle()

  if (error) {
    throw new Error(`Konnte Tenant-User nicht laden: ${error.message}`)
  }

  if (!tenant) {
    redirect("/onboarding")
  }

  return {
    authUserId: user.id,
    email: user.email ?? null,
    tenant,
  }
}

/**
 * Garantiert einen eingeloggten Admin. Bei fehlender Session oder fehlendem
 * Admin-Claim -> Redirect nach /admin/login.
 */
export async function requireAdminUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/admin/login")
  }
  if (user.app_metadata?.role !== "admin") {
    redirect("/admin/login?error=not_admin")
  }
  return user
}
