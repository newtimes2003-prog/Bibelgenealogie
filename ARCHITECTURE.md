# Architektur — Bibelgenealogie

Onboarding-Überblick über Aufbau, Datenflüsse und Konventionen. Sicherheits-
details (Auth, RLS, Bedrohungsmodell) stehen in
[SECURITY.md](./SECURITY.md).

> **Template-Hinweis:** Platzhalter wie `Bibelgenealogie` und projekt-
> spezifische Beschreibungen anpassen.

## Was ist Bibelgenealogie?

Interaktive Wiki- und Lernplattform für die Genealogie der Bibel.

## Tech-Stack

| Bereich | Technologie |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack im Dev) |
| UI | React 19, TypeScript 5.9 |
| Styling | Tailwind CSS v4 (Config nur in CSS), OKLCH, CSS-Variablen |
| Komponenten | shadcn/ui auf `@base-ui/react` (NICHT Radix) |
| Icons | `@hugeicons/react` (keine Emojis, kein lucide-react) |
| Validierung | `zod` |
| Datenbank | Supabase (PostgreSQL 17) mit Row Level Security |
| Auth | Supabase Auth (Cookies via `@supabase/ssr`) |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |

## Monorepo-Struktur

Turborepo + pnpm Workspaces (pnpm 9.15.9, Node ≥ 20).

```
apps/
  web/                  → Next.js-App
packages/
  ui/                   → geteilte UI-Bibliothek (@workspace/ui)
  eslint-config/        → geteilte ESLint-Config (Presets: next, react-internal)
  typescript-config/    → geteilte tsconfig (Presets: base, nextjs, react-library)
supabase/
  migrations/           → SQL-Migrationen (Baseline + Timestamp-präfixiert)
  migrations_archive/   → historische Migrationen (nicht angewandt)
  templates/            → HTML-Templates für Supabase-Auth-Mails
  config.toml           → Supabase-CLI-Konfiguration (lokal)
  seed.sql              → Dev-Seed (nur supabase db reset, nie in Produktion)
docs/                   → Migrations-Hygiene, DB-Audit
.github/                → CI, Dependabot, Repo-Instructions
.agents/skills/         → Lokale Claude-Skills (supabase, shadcn, ...)
scripts/                → Tooling (z. B. gen-types.mjs)
```

Imports aus dem UI-Paket: `@workspace/ui/components/<name>`,
`@workspace/ui/lib/utils` (`cn`).

### `apps/web` — wichtige Verzeichnisse

```
app/                    → App-Router-Routen
  user/                 → Bereich für eingeloggte Endnutzer (requireTenantUser)
  admin/                → Admin-Bereich (requireAdminUser)
  api/                  → Route-Handler (alle DB-Zugriffe server-seitig)
  actions/              → Server Actions
  onboarding/           → legt tenant_users nach Auth automatisch an
  {login,register,...}  → Auth-Seiten
components/             → App-spezifische Components
lib/                    → Server-Logik
  auth.ts               → getAuthUser, requireTenantUser, requireAdminUser
  supabase/
    client.ts           → Browser-Client (NUR Auth-State, keine DB-Queries)
    server.ts           → createClient (user-scoped) + createAdminClient (Service-Role)
types/
  database.types.ts     → generiert von Supabase CLI (predev / gen:types)
proxy.ts                → Auth-Session-Refresh + Route-Schutz /user, /admin
```

## Architektur-Grundprinzipien

1. **Kein direkter DB-Zugriff vom Client.** Der Browser ruft Supabase nie
   mutierend auf — alles läuft über Server Components, Server Actions oder
   Route-Handler unter `app/api`. `lib/supabase/client.ts` ist explizit
   **nur für Auth-State**.
2. **RLS deny-by-default, Service-Role serverseitig.** Es gibt **keine**
   permissiven Policies in der Baseline. Datenzugriff = `createAdminClient()`
   aus `lib/supabase/server.ts`, vom serverseitigen Code aufgerufen.
3. **Capabilities aus dem Schema lesen.** Beispiel: Admin =
   `auth.users.app_metadata.role === 'admin'`. App-spezifische Capabilities
   in `tenant_users` als Spalten oder über eigene Tabellen.

## Datenflüsse

### Request-Lebenszyklus

```
Browser
  → proxy.ts (Next.js "proxy" / Middleware)
       • aktualisiert Supabase-Session (Cookies via @supabase/ssr)
       • Route-Schutz: nicht eingeloggt + /user|/admin → /login bzw. /admin/login
       • Admin-Check: app_metadata.role != "admin" → /admin/login?error=not_admin
  → Server Component / Server Action / Route-Handler
       • createClient() (user-scoped, RLS aktiv → für tenant_users-Lookup)
       • createAdminClient() (Service-Role, RLS umgangen → für App-Daten)
       • requireTenantUser() / requireAdminUser() als Gate
  → Supabase Postgres
```

### Supabase-Client-Factories (`lib/supabase/`)

| Factory | Schlüssel | Zweck | RLS |
|---|---|---|---|
| `createClient()` (server.ts) | publishable + User-Cookies | Auth-Lookup, RLS-geprüfte Reads | **aktiv** |
| `createAdminClient()` (server.ts) | `SUPABASE_SECRET_KEY` | App-Datenzugriff (alle Tabellen) | **umgeht RLS** |
| `createClient()` (client.ts) | publishable | Browser, nur Auth-State | aktiv (faktisch leer, keine DB-Reads) |

Sensible Module wie `lib/pricing.ts` (Beispiel) sind mit
`import "server-only"` markiert.

### Autorisierungs-Helfer (`lib/auth.ts`)

- **`getAuthUser()`** — optionaler Login-Check (returnt `User | null`),
  ohne Redirect.
- **`requireTenantUser()`** — garantiert eingeloggten User mit
  `tenant_users`-Zeile. Bei fehlender Session → `/login`. Bei fehlendem
  Tenant → `/onboarding`. Liefert `{ authUserId, email, tenant }`.
- **`requireAdminUser()`** — verlangt `app_metadata.role === "admin"`,
  sonst Redirect zu `/admin/login`.

## Auth- und Onboarding-Flow

```
1. /register   → Supabase Auth (E-Mail+Pass, OAuth, …)
                 → E-Mail-Bestätigung (Template: supabase/templates/confirmation.html)
2. /auth/...   → Callback setzt Session-Cookies
3. /onboarding → liest auth.users, prüft tenant_users.auth_user_id
                 → falls fehlend: insert tenant_users mit auth_user_id, email, display_name
                 → redirect /user
4. /user/*     → requireTenantUser() schützt alle Seiten
```

Es gibt **keinen DB-Trigger** auf `auth.users` → die Anlage von
`tenant_users` passiert ausschließlich über `/onboarding`.

## Build, Test & CI

- **Dev:** `pnpm dev` (Turbopack).
- **Build:** `pnpm build`.
- **Typecheck:** `pnpm typecheck` (= `turbo typecheck` über alle Workspaces).
- **Lint:** `pnpm lint`.
- **Typen-Regeneration:** Root-`predev`-Script (`node scripts/gen-types.mjs`)
  ruft `supabase gen types typescript --project-id "<cloud-id>"` und schreibt
  atomar nach `apps/web/types/database.types.ts`. Bei Offline / Auth-Fehler
  / leerem Output bleibt die bestehende Datei unverändert (Skip mit Hinweis,
  exit 0). Manuell aufrufbar via `pnpm gen:types`.
- **CI:** `.github/workflows/ci.yml` — Job `quality` (install/typecheck/lint,
  ohne Secrets) + Job `build` (mit Build-Secrets).

## Datenbank-Konventionen

- **Migrationen:** Baseline in `00000000000001_baseline_schema.sql`,
  Inkremente als `YYYYMMDDHHmmss_<beschreibung>.sql`. Idempotent schreiben.
- **Nie `select('*')`** — explizite Spaltenliste.
- **RLS** auf allen Tabellen aktiv, keine permissiven Policies (Default
  dieses Skeletts) — Zugriff nur via Service-Role serverseitig.
- **Indizes** auf Owner-Spalten und häufige Filter.
- **Trigger:** `set_updated_at()` generisch + `notify pgrst, 'reload schema'`
  am Ende größerer Migrationen.
