---
applyTo: "**"
---

# Project: Bibelgenealogie

Kompakte Quelle für KI-Assistenten. Vollständige Doku: [`CLAUDE.md`](../../CLAUDE.md),
[`ARCHITECTURE.md`](../../ARCHITECTURE.md), [`SECURITY.md`](../../SECURITY.md).

> **Template-Hinweis:** Platzhalter ersetzen, projekt-spezifische
> Tabellen und Capabilities ergänzen.

## Was ist Bibelgenealogie?

Interaktive Wiki- und Lernplattform für die Genealogie der Bibel.

## Monorepo-Struktur

Turborepo + pnpm Workspaces, pnpm 9.15.9, Node ≥ 20.

```
apps/
  web/                  → Next.js 16 App (einzige App)
packages/
  ui/                   → Shared UI-Bibliothek (@workspace/ui, shadcn auf base-ui)
  eslint-config/        → Shared ESLint
  typescript-config/    → Shared tsconfig
supabase/
  migrations/           → Baseline + Timestamp-Inkremente
  templates/            → HTML für Supabase-Auth-Mails
  config.toml, seed.sql
```

## Tech-Stack (Kurz)

| Technologie | Details |
|---|---|
| Next.js | 16, App Router, Turbopack im Dev |
| React | 19 |
| TypeScript | 5.9 |
| Tailwind CSS | v4 (Config nur in `packages/ui/src/styles/globals.css`) |
| shadcn/ui | Style in `apps/web/components.json` festgelegt, Icons `hugeicons` |
| UI-Primitives | `@base-ui/react` (NICHT Radix UI!) |
| Validierung | `zod` |
| Datenbank | Supabase (PostgreSQL 17) |
| Auth | Supabase Auth (Cookies via `@supabase/ssr`) |

## Forbidden

| Python | Flask | Social Share | Emojis | `select('*')` | Radix UI | lucide-react |

- **Emojis:** verboten überall (auch in Daten-Arrays, JSX-Strings,
  Kommentare). Stattdessen Hugeicons.
- **`select('*')`:** niemals — immer explizite Spaltenliste.
- **Browser-DB-Zugriff:** verboten — alle Datenzugriffe über Server
  Components, Server Actions oder `app/api/*`. `lib/supabase/client.ts`
  ist NUR für Auth-State auf dem Client.

## Konventionen

### Imports

- UI: `@workspace/ui/components/<name>`
- `cn`: `@workspace/ui/lib/utils`
- App-Code: `@/...` (relativ zu `apps/web/`)
- DB-Typen: `@/types/database.types`

### Styling

- Tailwind v4 — Config ausschließlich in `packages/ui/src/styles/globals.css`
- CSS-Variablen, OKLCH-Farben, keine hartkodierten Hex/RGB
- Dark Mode: `next-themes` mit `attribute="class"`

## Scripts

```bash
pnpm dev          # alle Apps (Turbopack)
pnpm build
pnpm lint
pnpm typecheck
pnpm format
pnpm gen:types    # Supabase-Typen regenerieren
```

## Supabase

### Projekt

- **Project ID (Cloud):** `REPLACE_WITH_SUPABASE_PROJECT_REF`
- **Lokale Config:** `supabase/config.toml`
- **PostgreSQL:** 17

### Sicherheits-Grundsatz

- **RLS auf allen Tabellen, deny-by-default.** Keine permissiven Policies
  in der Baseline. Datenzugriff läuft über den **Service-Role-Key**
  serverseitig (`createAdminClient()` in `lib/supabase/server.ts`).

### Umgebungsvariablen

- `NEXT_PUBLIC_SUPABASE_URL` — öffentlich
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — öffentlich (`sb_publishable_…`)
- `SUPABASE_SECRET_KEY` — **server-only** (`sb_secret_…`)

### TypeScript-Typen

- **Datei:** `apps/web/types/database.types.ts` — generiert, nicht manuell editieren.
- **Regenerieren:** via `pnpm gen:types` (atomarer Schreibvorgang, bei
  Offline bleibt die alte Datei bestehen).
- **Verwendung:** `import type { Database } from "@/types/database.types"`
- Clients immer typisieren: `createServerClient<Database>(…)`.

### Datenbank-Richtlinien

- Tabellennamen `snake_case` Singular.
- Jede Tabelle hat `id` (bigint identity oder uuid).
- Timestamps `created_at` / `updated_at` (letzteres via Trigger
  `set_updated_at()`).
- Foreign Keys mit explizitem `on delete`.
- Indizes auf Owner-/Filter-/Sortierspalten.

### Kern-Tabellen (Übersicht)

Vollständiger Schnappschuss: [`docs/db-audit.md`](../../docs/db-audit.md).

| Tabelle | Zweck |
|---|---|
| `tenant_users` | App-User. 1:1 zu `auth.users` via `auth_user_id`. |

(Weitere Tabellen hier eintragen, sobald sie via Migrationen angelegt werden.)

## Agent Skills

Domain-Wissen liegt in `.agents/skills/`. Werden automatisch geladen.

| Skill | Pfad | Trigger |
|---|---|---|
| `supabase` | `.agents/skills/supabase/SKILL.md` | Supabase: DB, Auth, Storage, RLS, Clients, Migrations |
| `supabase-postgres-best-practices` | `.agents/skills/supabase-postgres-best-practices/SKILL.md` | Postgres-Performance, Schema-Design, Query-Optimierung |
| `shadcn` | `.agents/skills/shadcn/SKILL.md` | shadcn/ui Komponenten, CLI, Komposition, Base UI |

## Workflow-Detail

Siehe [`dev-workflow.instructions.md`](./dev-workflow.instructions.md).
