# Migrations-Hygiene — Bibelgenealogie

Wie die DB reproduzierbar aus dem Repo aufgebaut wird.

## Aufbau

```
supabase/migrations/            ← wird angewandt (db reset / db push)
  00000000000001_baseline_schema.sql   (kompletter Ausgangsstand)
  YYYYMMDDHHmmss_<beschreibung>.sql    (inkrementelle Änderungen)
supabase/migrations_archive/    ← NICHT angewandt (Reserve für historische Stände)
```

Ein frischer Aufbau läuft als: **Baseline → Inkremente in
Versionsreihenfolge.**

## Regeln

- **Eindeutige Versionen:** Das führende Zahlen-Token vor dem ersten `_`
  ist die Migrationsversion und **muss eindeutig** sein. Doppelte Präfixe
  lassen `supabase db reset` / `db push` fehlschlagen bzw. machen die
  Reihenfolge undefiniert. Reihenfolge = aufsteigende Sortierung dieses
  Tokens.
- **Format neuer Inkremente:** `YYYYMMDDHHmmss_<snake_case>.sql`
  (UTC-Timestamp). Beispiel: `20260601090000_add_application_priority.sql`.
- **Baseline bleibt unverändert.** Neue Spalten/Tabellen kommen immer als
  zusätzliche Migration — die Baseline wird nur dann neu geschrieben, wenn
  die alte Historie ohnehin nirgendwo mehr angewendet werden muss.
- **Archiv bleibt außen vor:** `supabase/migrations_archive/` liegt bewusst
  außerhalb von `supabase/migrations/` und wird vom CLI nicht angewandt.
- **Idempotent schreiben:** `create … if not exists`, `create or replace`,
  `drop … if exists`, damit ein erneuter Lauf nicht bricht.
- **PostgREST-Cache reloaden** am Ende größerer Migrationen mit
  `notify pgrst, 'reload schema';` — sonst sieht der API-Layer neue
  Tabellen erst nach Service-Restart.

## Wie der Maintainer Migrationen anwendet

Drei Wege, je nach Setup:

**A) Cloud, manuell (kein CLI-Login nötig)**
1. Datei-Inhalt aus `supabase/migrations/<datei>.sql` kopieren.
2. Supabase Dashboard → SQL Editor → New query → einfügen → Run.

**B) Cloud, CLI (`supabase db push`)**
```bash
supabase link --project-ref <cloud-id>   # einmalig
supabase db push
```
Pusht alle lokalen Migrationen, die der Cloud noch fehlen.

**C) Lokal mit Docker (`supabase db reset`)**
```bash
supabase start            # einmalig
supabase db reset         # spielt Baseline + Inkremente + seed.sql ein
```

KI-Assistenten **schreiben** Migrationen in
`supabase/migrations/`, **spielen sie aber nicht ein**. Die Anwendung macht
der Maintainer.

## Reproduzierbarer Aufbau testen

Wer Docker hat:

```bash
supabase db reset      # baut Baseline + alle Inkremente frisch auf
```

Läuft das ohne Fehler durch, ist der Aufbau reproduzierbar.

## Konventionen für inkrementelle Migrationen

- **Eine Migration = eine logische Änderung.** Nicht 5 unzusammenhängende
  Refactorings in einer Datei.
- **Spalten löschen niemals ohne Hinweis** — erst Code anpassen, dann
  Migration mit `if exists`. Auf Cloud-Schemata mit Daten ggf. einen
  Backup-Schritt davor.
- **Trigger und Funktionen** mit `create or replace` definieren und
  Trigger vorher droppen (`drop trigger if exists ... ;`), damit
  Wiederholungen sauber durchlaufen.
- **RLS:** Neue Tabelle = `alter table … enable row level security;` direkt
  in derselben Migration. Dieses Skelett folgt aktuell „service-role-only" (keine
  permissiven Policies); neue Tabellen erben dieses Muster.
- **Indizes** auf Owner-Spalten und alle Filter-/Sortierfelder, die in der
  App-UI auftauchen.
