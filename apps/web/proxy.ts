import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"

/**
 * Next.js "proxy" (ehem. Middleware) — refresht bei jedem Request die
 * Supabase-Auth-Session und schützt definierte Pfad-Präfixe.
 *
 * Wichtig:
 *   - Keine DB-Queries hier (nur Auth-Cookie-Refresh ist erlaubt).
 *   - Alle Datenzugriffe laufen über API-Routen (app/api) / Server Actions —
 *     NICHT in diesem Proxy.
 *
 * Pfad-Konvention (anpassen je nach App):
 *   - `/user/*`   → eingeloggter Endnutzer, Redirect zu `/login`
 *   - `/admin/*`  → Admin-Bereich, Redirect zu `/admin/login`
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value)
          }
          response = NextResponse.next({ request })
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options)
          }
        },
      },
    },
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Benutzer-Bereich – Auth nötig
  if (pathname.startsWith("/user") && !user) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    url.searchParams.set("next", pathname)
    return NextResponse.redirect(url)
  }

  // Admin-Bereich – Auth + Admin-Claim nötig
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!user) {
      const url = request.nextUrl.clone()
      url.pathname = "/admin/login"
      return NextResponse.redirect(url)
    }
    const isAdmin = user.app_metadata?.role === "admin"
    if (!isAdmin) {
      const url = request.nextUrl.clone()
      url.pathname = "/admin/login"
      url.searchParams.set("error", "not_admin")
      return NextResponse.redirect(url)
    }
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match alle Pfade außer:
     * - _next (Next.js internals)
     * - statische Assets
     */
    "/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}
