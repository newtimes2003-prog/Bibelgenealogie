# Setup — neues Projekt aus diesem Template

Schritt-für-Schritt-Anleitung, um aus diesem Skelett ein lauffähiges Projekt
zu machen — entweder als **neues Repo** oder durch **Transformation eines
bestehenden Projekts**.

## 1. Repo anlegen

```bash
# Neues Repo
git init my-project
cp -r /pfad/zu/monorepo-template/* /pfad/zu/monorepo-template/.* my-project/
cd my-project
# Falls .git aus dem Template versehentlich mitkommt:
rm -rf .git && git init
```

## 2. Platzhalter ersetzen

Alle Platzhalter in der Form `{{...}}` und `REPLACE_WITH_...`:

| Platzhalter | Wo? | Beispielwert |
|---|---|---|
| `{{PROJECT_NAME}}` | CLAUDE.md, ARCHITECTURE.md, SECURITY.md, README.md, package.json, supabase/config.toml, supabase/templates/*.html, app/layout.tsx, app/page.tsx, docs/migrations.md | `my-project` |
| `{{PROJECT_DESCRIPTION}}` | CLAUDE.md, ARCHITECTURE.md, README.md, app/layout.tsx | `Kurzbeschreibung was die App tut` |
| `{{PROJECT_DOMAIN}}` | SECURITY.md, supabase/config.toml | `myproject.com` |
| `REPLACE_WITH_SUPABASE_PROJECT_REF` | scripts/gen-types.mjs, apps/web/.env.example | Cloud-Project-Ref aus Supabase-Dashboard |

Schnelle Massen-Ersetzung (UNIX/Git Bash):

```bash
# Beispiel: alles auf my-project umstellen
grep -rl '{{PROJECT_NAME}}' . | xargs sed -i 's/{{PROJECT_NAME}}/my-project/g'
grep -rl 'REPLACE_WITH_SUPABASE_PROJECT_REF' . | xargs sed -i 's/REPLACE_WITH_SUPABASE_PROJECT_REF/<dein-project-ref>/g'
```

PowerShell-Variante:

```powershell
Get-ChildItem -Recurse -File -Exclude node_modules,.next,.git |
  ForEach-Object { (Get-Content $_.FullName -Raw) -replace '{{PROJECT_NAME}}','my-project' | Set-Content $_.FullName -NoNewline }
```

## 3. Supabase-Cloud-Projekt verbinden

1. **Cloud-Projekt anlegen** im Supabase-Dashboard.
2. **Project-Ref** notieren (`abcdefghijklmnopqrst` — 20 Zeichen).
3. **API-Keys kopieren**: `Project Settings → API`:
   - `NEXT_PUBLIC_SUPABASE_URL` (Project-URL)
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`)
   - `SUPABASE_SECRET_KEY` (`sb_secret_…`) — **server-only**, nie ins Frontend
4. **`apps/web/.env.local` anlegen** (Vorlage: `apps/web/.env.example`).
5. **Baseline-Schema einspielen**:
   - Entweder Dashboard → SQL Editor → Inhalt von
     `supabase/migrations/00000000000001_baseline_schema.sql` einfügen und
     ausführen.
   - Oder per CLI: `supabase link --project-ref <ref>` dann `supabase db push`.
6. **`scripts/gen-types.mjs` anpassen**: `PROJECT_ID` auf dein Project-Ref
   setzen.

## 4. Install + Smoke-Test

```bash
pnpm install
pnpm typecheck      # muss grün sein
pnpm lint           # muss grün sein
pnpm dev            # Web auf http://localhost:3000
```

Beim ersten `pnpm dev` läuft das `predev`-Script und holt die TypeScript-
Typen aus dem Cloud-Projekt (`apps/web/types/database.types.ts`).

## 5. Eigene Domain-Logik einbauen

Was im Skelett bewusst leer ist:

- **`apps/web/app/`** — nur `layout.tsx`, `page.tsx`, `globals.css`. Hier
  kommen `/user/*`, `/admin/*`, `/api/*`, Auth-Seiten (`/login`,
  `/register`, …), und der `/onboarding`-Endpoint hin.
- **`supabase/migrations/`** — nur eine minimale Baseline mit `tenant_users`
  und dem `auth.users`-Link. Weitere Tabellen kommen als neue Migrationen
  hinzu (siehe [docs/migrations.md](./docs/migrations.md)).
- **`apps/web/components/`** — nur `theme-provider.tsx`. Eigene
  App-Komponenten hier hinzufügen.

Was als Pattern bereits drin ist:

- **`apps/web/lib/auth.ts`** — `getAuthUser`, `requireTenantUser`,
  `requireAdminUser`. Die Tabellenreferenz auf `tenant_users` und die
  Redirect-Targets (`/login`, `/onboarding`, `/admin/login`) ggf. anpassen.
- **`apps/web/lib/supabase/{client,server}.ts`** — Supabase-Client-Factories
  (Browser, user-scoped Server, Admin Server).
- **`apps/web/proxy.ts`** — Route-Schutz für `/user/*` und `/admin/*`.
- **`packages/ui`** — 17 shadcn-Komponenten auf `@base-ui/react`.

## 6. CI / Repo-Settings

- **GitHub-Secrets** für CI-Build (`.github/workflows/ci.yml`):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `SUPABASE_SECRET_KEY`
  - (Weitere Service-Keys je nach Integrationen.)
- **Dependabot** ist via `.github/dependabot.yml` aktiv (weekly).
- Optional in Repo-Settings → Code security: „Dependabot security updates"
  und „Dependabot alerts" aktivieren.

## 7. Transformation eines bestehenden Projekts

Wenn ein altes Projekt auf diese Struktur umgestellt werden soll:

1. **Inhalt sichern**: alte `app/`, `components/`, `lib/`, `public/` an
   einen Ort kopieren.
2. **Template auspacken** ins Repo-Root (oder leeres Repo).
3. **Alte Code-Dateien** nach `apps/web/app/`, `apps/web/components/`,
   `apps/web/lib/`, `apps/web/public/` einfügen.
4. **Imports korrigieren**: `@/...` zeigt auf `apps/web/` (nicht mehr Root).
   DB-Typen aus `@/types/database.types`.
5. **Bestehende Migrationen** nach `supabase/migrations/` mit dem
   Timestamp-Format (Format: `YYYYMMDDHHmmss_<name>.sql`). Wenn die alten
   Migrationen sehr viele sind: zu einer Baseline konsolidieren und alte
   nach `supabase/migrations_archive/` verschieben.
6. **`pnpm install`** → `pnpm typecheck` → Pfad-Probleme fixen.

## 8. Inhalte-Checkliste vor Go-Live

- [ ] Alle `{{PROJECT_NAME}}` / `{{PROJECT_DOMAIN}}` ersetzt
- [ ] `scripts/gen-types.mjs` hat richtige `PROJECT_ID`
- [ ] `apps/web/.env.local` mit echten Werten gefüllt
- [ ] `supabase/templates/*.html` mit eigener Marke (oder eigene
      Templates eingefügt)
- [ ] CLAUDE.md / ARCHITECTURE.md / SECURITY.md domain-spezifisch
      angepasst (Vokabular, Capabilities, Bedrohungen)
- [ ] `.github/instructions/main.instructions.md` projekt-spezifisch
      gemacht
- [ ] CI-Secrets im GitHub-Repo gesetzt
- [ ] Erste echte Migration angelegt (jenseits der Baseline-Vorlage)
