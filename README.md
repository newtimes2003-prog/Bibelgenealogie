# Bibelgenealogie

Interaktive Wiki- und Lernplattform für die Genealogie der Bibel.

## Stack

Next.js 16 (App Router) · React 19 · Tailwind v4 · TypeScript 5.9 ·
Supabase (Postgres + Auth). Monorepo mit Turborepo + pnpm.

## Setup

Erstmaliger Aufbau auf einem neuen Rechner:

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local      # Werte eintragen
pnpm dev                                          # Web auf http://localhost:3000
```

Supabase-Migrationen liegen in `supabase/migrations/`. Baseline-Schema
einmalig im Cloud-Projekt anwenden (Dashboard → SQL Editor → Inhalt von
`00000000000001_baseline_schema.sql`), oder über die Supabase-CLI:

```bash
supabase link --project-ref <cloud-id>
supabase db push
```

Erstmaliger Aufbau aus diesem Template: siehe [SETUP.md](./SETUP.md).

## Weiterführend

- [SETUP.md](./SETUP.md) — Schritte zur Inbetriebnahme + Platzhalter-Liste.
- [CLAUDE.md](./CLAUDE.md) — Arbeitsanweisungen für KI-Assistenten und neue
  Mitwirkende (harte Regeln, Konventionen, Vokabular).
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Aufbau, Datenflüsse, Domain-Modell.
- [SECURITY.md](./SECURITY.md) — Auth, RLS, Secrets, Bedrohungsmodell.
- [docs/migrations.md](./docs/migrations.md) — Migrations-Hygiene
  (Baseline + Timestamp).
