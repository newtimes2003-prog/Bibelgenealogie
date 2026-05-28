# Sicherheit — Bibelgenealogie

Sicherheitsmodell, Schutzmechanismen und Bedrohungsmodell. Allgemeiner
Aufbau steht in [ARCHITECTURE.md](./ARCHITECTURE.md).

> **Template-Hinweis:** Projekt-spezifische Details (E-Mail-Adresse für
> Security-Meldungen, weitere Capabilities) anpassen.

## Sicherheits-Verantwortliche / Meldung

Sicherheitslücken bitte vertraulich melden (kein öffentliches Issue):
`security@{{PROJECT_DOMAIN}}` (Kontaktadresse vor Veröffentlichung bestätigen).
Bitte Reproduktion und betroffene Route/Komponente angeben.

## Schutzschichten im Überblick

1. **Proxy** (`apps/web/proxy.ts`) — Session-Refresh, Route-Schutz für
   `/user/*` und `/admin/*`.
2. **App-Autorisierung** — `requireTenantUser()` / `requireAdminUser()` in
   `lib/auth.ts`.
3. **Datenbank-RLS** — Postgres erzwingt deny-by-default; alle App-Tabellen
   sind effektiv service-role-only.

Defense in Depth: selbst bei einem App-Bug bleibt RLS die letzte
Verteidigungslinie — ohne Service-Role-Key ist die DB für den Client
unsichtbar.

## Authentifizierung

- **Supabase Auth** mit Cookies via `@supabase/ssr`. Server-Code identifiziert
  immer mit **`supabase.auth.getUser()`** (validiert das JWT serverseitig)
  — nicht mit `getSession()`.
- **Proxy/Middleware** (`apps/web/proxy.ts`) refresht bei jedem Request die
  Session über Cookies und schützt:
  - `/user/*` ohne User → Redirect `/login?next=<pfad>`
  - `/admin/*` (außer `/admin/login`) ohne User → `/admin/login`
  - `/admin/*` mit User aber ohne Admin-Claim → `/admin/login?error=not_admin`
- **`tenant_users`** ist die App-User-Tabelle. Sie wird beim ersten Login
  über `/onboarding` automatisch aus `auth.users` befüllt (kein DB-Trigger).
  `requireTenantUser()` redirected zu `/onboarding`, falls die Zeile fehlt.

## Autorisierung

- **Tenant-Isolation:** Jede App-Tabelle hat eine `owner_id`-Spalte (FK auf
  `tenant_users.id`). Serverseitige Queries filtern explizit nach
  `owner_id = tenant.id`. Querverkehr zwischen Tenants ist daher nur möglich,
  wenn der App-Code einen Filter vergisst — RLS würde es bei Service-Role
  trotzdem zulassen (siehe „Verstärkungspotenzial" unten).
- **Admin-Trennung:** Admin-Zugang läuft über
  `auth.users.app_metadata.role === 'admin'`. Setzt nur ein anderer Admin
  oder das Dashboard.

## Row Level Security (RLS)

- **Deny-by-default:** RLS ist auf **allen** Tabellen aktiviert. Es gibt
  **keine** permissiven Policies in der Baseline — der user-scoped Client
  (publishable Key) kann keine App-Tabelle lesen.
- **Service-Role umgeht RLS vollständig:** `createAdminClient()` in
  `lib/supabase/server.ts` nutzt `SUPABASE_SECRET_KEY`. Daher ausschließlich
  in vertrauenswürdigen Server-Routen verwenden — niemals im Client.
- **Verstärkungspotenzial:** Da App-Daten heute pro Tabelle service-role-only
  sind, hängt Mandantentrennung am App-Code (`.eq("owner_id", tenantId)`).
  Mittelfristig sollten owner-basierte Policies hinzukommen (z. B. mit
  `tenant_user_id_for_auth(auth.uid())` — Hilfsfunktion ist in der Baseline
  bereits enthalten).

## Secrets

- `SUPABASE_SECRET_KEY` und alle weiteren API-Secrets sind **server-only**.
  Module mit sensiblen Imports markieren mit `import "server-only"`.
- Nur `NEXT_PUBLIC_*` landet im Client-Bundle und gilt als **nicht geheim**
  (Supabase publishable Key, Base-URL, …).
- `.env.local` ist **gitignored** und liegt unter `apps/web/`.
  `apps/web/.env.example` dokumentiert alle Variablen mit Platzhaltern.
- **Keine hartkodierten Secrets** im Code. Ein geleakter Service-Role-Key
  muss als kompromittiert gelten und **rotiert** werden (Supabase-Dashboard
  → API → Rotate).

## Eingabevalidierung & Injection

- **Validierung:** Mutierende Routen sollten Bodys mit **`zod`** validieren
  (Dependency vorinstalliert).
- **SQL-Injection:** Supabase-Query-Builder parametrisiert; **kein String-
  Konkat von SQL**. Migrationen-Strings sind statisch.
- **XSS:** React escaped Standard-Inhalte; benutzergeneriertes HTML (falls
  je vorgesehen) mit `isomorphic-dompurify` o. ä. sanitisieren.
- **CSRF:** Supabase-Auth-Cookies sind `SameSite`-geschützt; Server Actions
  laufen über Next.js' eigenen CSRF-Schutz, mutierende Routen sind
  authentifiziert.

## Bedrohungsmodell (Kurzform)

| Bedrohung | Gegenmaßnahme |
|---|---|
| Fremder Datenzugriff per Browser | RLS deny-by-default + service-role-only DB-Zugriff |
| Vergessener `owner_id`-Filter im App-Code | Code-Review + (geplant) owner-basierte RLS-Policies |
| Service-Role-Leak | `import "server-only"`, `NEXT_PUBLIC_`-Trennung, Rotation bei Verdacht |
| XSS | React-Escaping; benutzergeneriertes HTML sanitisieren |
| SQL-Injection | parametrisierter Query-Builder |
| Brute-Force Login | Rate-Limiting per Supabase + ggf. App-seitige Sperre |
| CSRF | SameSite-Cookies, authentifizierte Mutationen |
