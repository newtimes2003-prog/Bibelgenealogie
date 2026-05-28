# CLAUDE.md — Arbeitsanweisungen für dieses Repo

Kurzleitfaden für KI-Assistenten (und neue Mitwirkende). Tiefe in
[ARCHITECTURE.md](./ARCHITECTURE.md) und [SECURITY.md](./SECURITY.md);
Migrations-Hygiene in [docs/migrations.md](./docs/migrations.md).

> **Template-Hinweis:** Diese Datei ist ein Skelett. Platzhalter wie
> `Bibelgenealogie`, `Interaktive Wiki- und Lernplattform für die Genealogie der Bibel` etc. ersetzen.

## Was ist Bibelgenealogie?

Interaktive Wiki- und Lernplattform für die Genealogie der Bibel.

Monorepo (Turborepo + pnpm, Node ≥ 20): Next.js 16 (App Router, React 19,
Tailwind v4) in `apps/web`, geteilte UI in `packages/ui`, Backend =
Supabase (Postgres + RLS + Auth).

## Zusammenarbeit mit dem Maintainer

- **Nie `git commit` ausführen** — der Maintainer committet selbst.
- **DB-Migrationen, `pnpm install` und Dev-Server-Neustart macht der Maintainer
  selbst.** Migrationen werden in `supabase/migrations/` als Datei abgelegt
  (KI-Assistent schreibt die Datei, spielt sie aber nicht ein). Vgl.
  [docs/migrations.md](./docs/migrations.md).

## Befehle

```bash
pnpm dev                       # alle Apps (Turbopack)
pnpm --filter web build        # Prod-Build
pnpm --filter web typecheck    # tsc --noEmit (muss grün sein)
pnpm --filter web lint
pnpm gen:types                 # Supabase-Typen frisch generieren
```

## Harte Regeln (Verboten)

- **Keine Emojis** — nirgends (auch nicht in Daten-Arrays / JSX-Strings /
  gerenderten Kommentaren). Stattdessen `@hugeicons/react`.
- **Kein `.select('*')`** — immer explizite Spaltenliste.
- **`@base-ui/react` als Primitive, NICHT Radix.** Kein `lucide-react`.
- **Kein direkter DB-Zugriff vom Browser.** Alles über Server Components,
  Server Actions (`app/actions/`) oder Route-Handler (`app/api/`).
- **Service-Role nie ins Client-Bundle.** `lib/supabase/server.ts`
  (`createAdminClient`) bleibt server-only. Sensible Module mit
  `import "server-only"` markieren.

## Sicherheit (Kurzform → Details in SECURITY.md)

- **RLS auf allen Tabellen, deny-by-default.** Es gibt **keine** permissiven
  Policies in der Baseline — Datenzugriff läuft ausschließlich über den
  Service-Role-Key serverseitig.
- **Auth = Supabase Auth.** Server-Code identifiziert immer mit
  `supabase.auth.getUser()` (validiert JWT serverseitig), nie nur mit
  `getSession()`. Cookies via `@supabase/ssr`.
- **`tenant_users`** ist die App-User-Tabelle (separat von `auth.users`).
  Onboarding-Route `/onboarding` legt den Eintrag automatisch an (`auth_user_id
  = auth.users.id`). `requireTenantUser()` in `lib/auth.ts` ist der
  Standard-Gate für `/user/*`.
- Secrets nur in `.env.local` (gitignored, liegt unter `apps/web/`). Vorlage:
  `apps/web/.env.example`. `NEXT_PUBLIC_*` ist öffentlich, alles andere
  server-only.

## Konventionen

- **Imports:** UI aus `@workspace/ui/components/<name>`, `cn` aus
  `@workspace/ui/lib/utils`; App-Code aus `@/...` (relativ zu `apps/web/`);
  DB-Typen aus `@/types/database.types`.
- **Styling:** Tailwind v4 nur in `packages/ui/src/styles/globals.css`,
  CSS-Variablen, OKLCH-Farben. Dark Mode via `next-themes` (Class-Strategie).
- **shadcn-Style** ist in `apps/web/components.json` festgelegt.
- **DB-Typen:** `apps/web/types/database.types.ts` ist **generiert**
  (Supabase CLI, Root-`predev`-Script) — nicht von Hand editieren.
- **Schema-Quelle:** Migrationen in `supabase/migrations/` + die generierten
  Typen. Baseline ist `00000000000001_baseline_schema.sql`; weitere Änderungen
  als `YYYYMMDDHHmmss_<beschreibung>.sql`.
- **Tabellen** `snake_case` Singular, FKs mit explizitem `on delete`,
  Indizes auf Filter-/FK-Spalten.

## Domain-Vokabular

Hier projekt-spezifische Begriffe pflegen, damit App-Texte und Code
konsistent bleiben. Beispiel:

- **Tenant-User / Nutzer** → ein `tenant_users`-Eintrag (1:1 zu
  `auth.users` via `auth_user_id`). Anrede konsistent halten (z. B. „du").
- **Admin** → User mit `auth.users.app_metadata.role === "admin"`. Prüft
  `requireAdminUser()` in `lib/auth.ts`.

## Weitere Quellen

- Domain-Skills: `.agents/skills/` (`supabase`,
  `supabase-postgres-best-practices`, `shadcn`).
- Repo-Detailregeln: `.github/instructions/main.instructions.md`,
  `.github/instructions/dev-workflow.instructions.md`.
- Migrations-Hygiene: [docs/migrations.md](./docs/migrations.md).
- Setup-Anleitung: [SETUP.md](./SETUP.md).
