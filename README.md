# DMS – Predigten, Vorträge, Bibel & Präsentationen

Private Web-App zum Verwalten von Predigten und Vorträgen, mit freier Bibel
(Konkordanz, Grundtext), Präsentationen und optionalem Claude-Assistenten.
Vollständiger Plan: [docs/PLAN.md](docs/PLAN.md).

**Genutzt wird DMS als Mac-App** (siehe unten). Die Server-Version (Docker/Traefik) bleibt im Code,
ist aber seit 2026-11-22 nicht mehr in Betrieb (dms.hausundrasen.de abgeschaltet).

## Stand

| Phase | Inhalt | Status |
|---|---|---|
| 1 | Grundgerüst, Design, Login + 2FA, Dashboard, ausklappbare Navigation, ⌘K | ✅ |
| – | Mac-App (DMG) über GitHub Actions | ✅ |
| 2 | Archiv & Editor (Tiptap), Versionen, Papierkorb, Bibelstellen-Erkennung, Filter, ⌘K-Dokumentsuche | ✅ |
| 3 | Import: Ordner/Dateien (DOCX, DOCM, DOC, RTF, TXT, PPTX, PDF), Angaben aus Dateinamen, Originale, Bericht, Rückgängig | ✅ (OCR für Scans offen) |
| 4 | Bibelzentrum: 8 freie Übersetzungen (6 dt., 3 engl.) parallel, Konkordanz, Grundtext + Strong-Lexikon, Querverweise, Lesezeichen/Notizen, Verse im Editor | ✅ |
| 5 | Volltextsuche mit deutschen Wortstämmen (FTS5 + Snowball), Relevanz, Textausschnitte; Themennetz (Zusammenführen, Oberthemen, Querbezüge), Reihen, Bibelbücher | ✅ |
| 6 | Präsentationen: Folien-Bausteine, 4 Designs, Entwurf aus Predigt, Vortrag mit Präsenter-Tasten, Referentenansicht (synchron), Beamer (2. Bildschirm), PPTX/PDF | ✅ |
| 7 | Claude-Assistent: Zusammenfassen, Themen/Bibelstellen, Gliederung, Vergleich, Folienentwurf, Archivfrage mit Quellen; Vorschau + Bestätigung vor jedem Aufruf; Schlüssel im macOS-Schlüsselbund; Opus 5.5 (Standard)/Sonnet 5.5/Haiku 5.5 | ✅ |
| – | Eigene Gliederung je Dokument (Reiter neben dem Manuskript) | ✅ |
| – | Neues Design: Editor als Papierblatt (Initiale, römische Ziffern I/II/III für Hauptpunkte, Sprechzeit), Konzept-Blatt mit Kernsatz/Ziel, Bibelstellen-Marken und Minuten („(6 Min.)“ am Zeilenende); Drucken & PDF unter `/ausgabe/[id]`: Manuskript/Gliederung/beides, A4/A5, Kanzelschrift, Notizen optional, Kopfzeile + Seitenzahlen | ✅ |

## Technik

- Next.js (App Router, TypeScript strict), Tailwind CSS 4, lucide-react
- SQLite über better-sqlite3 + Drizzle; Migrationen von Hand in `src/db/migrations/*.sql`
  (laufen beim Start, siehe `src/instrumentation.ts`)
- NextAuth (Credentials, JWT), TOTP-2FA mit Notfall-Codes, Login-Bremse je Konto/IP
- Docker hinter Traefik (`dynamic.yml`), Daten im Volume `dms_data` → `/data/app.db`
  (Endung `.db`, damit das restic-Server-Backup die Datei konsistent sichert)

## Server-Betrieb (optional, derzeit nicht genutzt)

```bash
cp .env.example .env   # Werte setzen
docker compose up -d --build
```

Tests und Typprüfung (auf dem Server ohne lokales Node):

```bash
docker run --rm -v "$PWD":/app -w /app node:22-alpine sh -c "npx tsc --noEmit && npx vitest run"
```

`ADMIN_EMAIL`/`ADMIN_PASSWORD` legen nur beim allerersten Start den Benutzer an;
danach Passwort in den Einstellungen ändern.

## Mac-App (DMG)

DMS gibt es zusätzlich als eigenständige Mac-App für Apple-Chips (M1–M4): ohne Server,
ohne Internet, ohne Login. Daten liegen in `~/Library/Application Support/DMS`
(`app.db`, später Originaldateien); sie bleiben bei Updates erhalten. Server-Version und
Mac-App haben **getrennte** Datenbestände.

- `desktop/main.js` – Electron-Hülle: startet den Next.js-Server (`output: "standalone"`,
  gebaut mit `DMS_DESKTOP=1`) als Hilfsprozess nur auf `127.0.0.1` mit freiem Port und
  öffnet ihn im App-Fenster.
- Schutz: Pro Start ein zufälliger Schlüssel (`DMS_LOCAL_TOKEN`), den nur das App-Fenster
  als Cookie bekommt; ohne ihn antwortet der Server mit 403 (`src/proxy.ts`). Kein Login nötig.
- `better-sqlite3` nutzt Node-API mit mitgelieferten Binärdateien – läuft ohne Neukompilieren in Electron.
- Gebaut wird auf GitHub Actions (`.github/workflows/desktop.yml`, macOS arm64) inkl. Probelauf
  der fertigen App. Neue Version: Tag `desktop-vX.Y.Z` pushen → Release mit DMG.
- Die App ist ad-hoc signiert (kein Apple-Entwicklerkonto): beim ersten Start
  *Systemeinstellungen → Datenschutz & Sicherheit → „Dennoch öffnen“*.

Lokal testen ohne DMG (auf einem Mac): `DMS_DESKTOP=1 npm run build && node desktop/prepare.mjs && cd desktop && npm install && npm start`.

## Bibeldaten

`node scripts/bible/build.mjs data/bible.db` lädt die freien Quellen (`scripts/bible/sources.mjs`, Cache in
`.bible-cache/`), prüft Lizenzen und Versanzahl und erzeugt `data/bible.db` (~140 MB, nur lesend genutzt).
Der Mac-Build macht das automatisch; die Datei liegt in der App unter `Resources/server/bible/bible.db`.
Übersetzungen: Luther 1912, Elberfelder 1905, Schlachter 1951 (CC BY), Elberfelder bibelkommentare.de
(CC BY-NC-ND), Textbibel 1906, KJV, BSB, WEB. Grundtext/Lexika: STEPBible (CC BY), Querverweise: OpenBible.info (CC BY).

## Lokal auf dem Mac entwickeln

Voraussetzungen: Xcode-Befehlszeilenwerkzeuge (`xcode-select --install`), Node.js 22 (z. B. `brew install node@22`),
GitHub-Zugang (`brew install gh && gh auth login`).

```bash
gh repo clone cbcf2yb7cf-beep/dms ~/Entwicklung/dms
cd ~/Entwicklung/dms
npm install
cp .env.example .env.local        # Werte prüfen
npm run bibel                     # einmalig: Bibeldaten
npm run dev                       # http://localhost:3000
```

Die Entwicklungsdaten liegen in `./data/` – getrennt von den echten Daten der installierten App.
Hinweise für Claude Code stehen in `CLAUDE.md`.
