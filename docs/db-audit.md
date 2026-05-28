# DB-Audit — Bibelgenealogie (Stand: Baseline 00000000000001)

Schnappschuss des Datenbankschemas nach Anwendung der Baseline-Migration.
Dient als Onboarding-Übersicht, ist kein Ersatz für die Migrationen oder
die generierten Typen (`apps/web/types/database.types.ts`).

> **Template-Hinweis:** Diese Datei wächst mit dem Schema. Bei jeder
> Tabellen-Migration hier eine Zeile ergänzen.

## Tabellen

### Auth/Tenant

| Tabelle | Owner | Zweck |
|---|---|---|
| `tenant_users` | — | App-User. 1:1 zu `auth.users` via `auth_user_id`. Enthält Profil-Basis (`email`, `display_name`, `is_active`). |

### Eigene Domain-Tabellen

(Hier werden Tabellen ergänzt, sobald sie via Migrationen angelegt
werden — Pattern: `application_entries`, `tasks`, `posts`, etc., je
nach Domain.)

## Helper

- **Funktion** `tenant_user_id_for_auth(uuid) → bigint` — mapped
  `auth.users.id` auf `tenant_users.id`. Nutzbar in owner-basierten
  RLS-Policies.
- **Funktion** `set_updated_at()` — generischer `updated_at`-Trigger,
  angehängt an `tenant_users` (und weiter, sobald Tabellen mit
  `updated_at` dazu kommen).

## RLS-Status

**Alle Tabellen** haben `enable row level security` gesetzt. **Keine**
permissiven Policies — die App greift ausschließlich über den
Service-Role-Key (`createAdminClient()`) zu. Vgl.
[SECURITY.md](../SECURITY.md#row-level-security-rls).
