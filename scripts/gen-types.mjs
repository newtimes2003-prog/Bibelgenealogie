#!/usr/bin/env node
/**
 * Generiert apps/web/types/database.types.ts aus dem Supabase-Cloud-Projekt.
 *
 * Verhalten:
 *   1. Schreibt in eine temporäre Datei neben dem Ziel.
 *   2. Validiert minimalen Inhalt ("export type Database").
 *   3. Erst dann atomares Überschreiben des Ziels.
 *   → Offline / Auth-Fehler / leerer Output beschädigen die existierende
 *     Datei NICHT. Es wird übersprungen und ein Hinweis ausgegeben.
 *
 * Aufruf: `node scripts/gen-types.mjs` (vom Repo-Root) oder via `predev` Script.
 */
import { spawn } from "node:child_process"
import {
  existsSync,
  statSync,
  renameSync,
  unlinkSync,
  openSync,
  closeSync,
  writeSync,
  readFileSync,
  mkdirSync,
} from "node:fs"
import { resolve, dirname } from "node:path"

// TODO: dein Supabase-Cloud-Project-Ref einsetzen.
// Findest du im Dashboard → Project Settings → General.
const PROJECT_ID = "REPLACE_WITH_SUPABASE_PROJECT_REF"
const OUT = resolve("apps/web/types/database.types.ts")
const TMP = OUT + ".tmp"
const VALIDATION_TOKEN = "export type Database"

mkdirSync(dirname(OUT), { recursive: true })

function skip(reason) {
  if (existsSync(TMP)) {
    try {
      unlinkSync(TMP)
    } catch {}
  }
  const note = existsSync(OUT)
    ? "Bestehende database.types.ts bleibt unverändert."
    : "Achtung: keine database.types.ts vorhanden — typecheck wird scheitern, bis ein Online-Lauf gelingt."
  console.log(`[gen-types] Skipping (${reason}). ${note}`)
  process.exit(0)
}

const fd = openSync(TMP, "w")
// shell: true für Windows-Kompatibilität (npx ist dort eine .cmd-Datei und
// muss durch die Shell aufgelöst werden — sonst spawn EINVAL).
// Command als einzelner String, um DEP0190 zu vermeiden (deprecated mit args+shell).
// PROJECT_ID ist hardcoded → kein Injection-Risiko.
const cmd = `npx supabase gen types typescript --project-id ${PROJECT_ID} --schema public`
const child = spawn(cmd, { stdio: ["ignore", "pipe", "inherit"], shell: true })

child.stdout.on("data", (chunk) => writeSync(fd, chunk))

child.on("error", (err) => {
  closeSync(fd)
  skip(`spawn error: ${err.message}`)
})

child.on("close", (code) => {
  closeSync(fd)

  if (code !== 0) return skip(`supabase CLI exit ${code}`)

  let stat
  try {
    stat = statSync(TMP)
  } catch {
    return skip("temp file missing")
  }
  if (stat.size === 0) return skip("empty output")

  const head = readFileSync(TMP, "utf8").slice(0, 500)
  if (!head.includes(VALIDATION_TOKEN)) return skip("validation failed (header token missing)")

  renameSync(TMP, OUT)
  console.log(`[gen-types] OK (${stat.size} bytes) → ${OUT}`)
})
