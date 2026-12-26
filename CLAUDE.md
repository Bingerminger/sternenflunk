# CLAUDE.md

Hinweise für Claude Code (oder andere AI-Agents) zur Arbeit mit diesem Repository.

## Project Overview

**Sternenflunk** ist die generalisierte Schwester von „Sternenfunk": ein
tägliches Paar-**Flunkoskop** (seit 2.0 der offizielle Begriff in allen
sichtbaren Texten — „Horoskop“ nur noch, wo echte Horoskope gemeint sind)
für **ein beliebiges Paar**. Beim Onboarding werden
zwei Namen + zwei Sternzeichen erfasst (jede Konstellation: m/w, w/w, m/m,
gleiches Zeichen doppelt — alles gleichwertig). Humorvoll, liebevoll
frotzelnd, leicht frivol, Fake-Präzision als Humor-Werkzeug.

**Tonlage-Regeln für Content (`lib/Content.php`):**
- Liebevoll frotzeln, nie verletzen. Frivol = zwinkernd, nie explizit.
- **Generisch bleiben:** Texte müssen für jede Namens-/Zeichen-/Geschlechts-
  Kombination funktionieren. Deshalb: KEINE Pronomen für {PARTNER}/{WER},
  keine Geschlechter-Rollen, keine Berufs-/Alters-Klischees.
- Keine Witze über Körper, Alter, Kinder(-losigkeit) oder Defizite.
  Zeichen-Klischees (Sturheit, Drama, Listen) sind ok — immer als Stärke
  mit Augenzwinkern erzählt.
- Platzhalter in `{GROSSBUCHSTABEN}` füllt der Generator
  ({NAME}, {PARTNER}, {SIGN}, {SIGN_PLURAL}, {A}, {B}, {WER}, {ANDERE},
  {ZEIT}, {SUNSET}, {MIN}, {BIS}, {ORT}, {LABEL}).

## Architecture

- **Kein Build-Step, keine DB, kein Composer.** PHP ≥ 8.1 + Vanilla JS + JSON.
- Stammdaten: `data/couple.json` (via `POST api.php?action=setup`,
  Onboarding & Admin nutzen denselben Endpoint). `since` = Erstinstallation
  = Kalender-Untergrenze (Epoche); bleibt bei Stammdaten-Änderungen erhalten.
- **Admin-PIN:** beim Onboarding festgelegt (4–8 Ziffern, `Couple::PIN_PATTERN`),
  als `password_hash` in `data/pin.php` (seit 2.3; vorher `pinHash` in
  couple.json — `Couple::load()` zieht den Alt-Stand von selbst um). Grund:
  nginx liefert `data/*.json` direkt aus, eine PHP-Datei mit `exit` davor
  nicht. Den Hash nie wieder in eine JSON-Datei schreiben. Jede Stammdaten-Änderung
  verlangt `pin` im Body (falsch → 403 wrong_pin), optional `newPin` zum
  Wechseln. Fehlt der Hash (Datei gelöscht), verhält sich setup wie Onboarding
  und legt die PIN an (`meta.pinSet` steuert das Frontend-Formular).
  **Invariante: Die PIN ist NICHT Teil des coupleKey** — PIN-Wechsel darf
  die Zeitlinie nicht verschieben. Leichte Barriere, bewusst ohne
  Rate-Limiting/Sessions (Heimnetz).
- `api.php?action=day&date=…` → generiert/liefert den Tag.
  Kein Setup = 409, Zukunft = 403, vor `since` = 404.
- **Determinismus-Invariante:** `HoroscopeGenerator::day($date, $couple)` ist
  eine reine Funktion aus Datum + coupleKey (Rng = xorshift32 mit crc32-Seed
  `"$date|sektion|$coupleKey"`). Einmal ausgelieferte Tage werden zusätzlich
  in `data/days/YYYY-MM-DD.json` eingefroren (inkl. `coupleKey`) und nur
  ausgeliefert, wenn der Key noch stimmt — sonst Neugenerierung.
  `Couple::save()` löscht bei Key-Wechsel alle eingefrorenen Tage.
- **Kompatibilitätskurve ist gestimmt** (Basis 73, Wellen 15/3.9 + 6/11.3,
  Rauschen ±8, Clamp 42–99.5): Ø ≈ 73 %, ~4–10 Jackpot- (≥ 96) und ~2–6
  Chaos-Tage (≤ 48) pro Jahr. Die Phasen sind pro Paar aus dem coupleKey
  abgeleitet (Jackpot-Tage individuell). Mechanik/Schwellen nicht anfassen.
- **Zeichen-System (`lib/Zodiac.php`):** 12 Zeichen mit Element; Chronotyp
  (Energie-Peak-Fenster) hängt am Element — Feuer früh, Erde vormittags,
  Luft nachmittags, Wasser abends. `Content::ELEMENT_COMBO` deckt mit 10
  sortierten Element-Paaren alle 144 Zeichen-Kombinationen ab
  (+ `SAME_SIGN`-Texte bei Zeichengleichheit).
- Neue Pool-Einträge in `Content.php` sind jederzeit ok (Sektionen haben
  eigene Rngs; bereits eingefrorene Tage bleiben unberührt).
- **2.0-Sektionen** `sternbild`, `spiel` (Gutscheine, Wer-von-uns, Funk),
  `pflege` (Sofa-Modus) haben eigene Seeds (`|sternbild|`, `|gutschein|`,
  `|wervonuns|`, `|funk-a|`, `|pflege-a|` …). Neue Top-Level-Sektionen in
  `HoroscopeGenerator::ADDON_KEYS` eintragen: api.php rüstet sie in
  eingefrorenen Alt-Tagen per `$day +=` nach (nur fehlende Schlüssel,
  Eingefrorenes bleibt unverändert) und friert neu ein.
- **Sternbild-Formen** gibt es doppelt: Artikel/Nomen in
  `HoroscopeGenerator::STERNBILD_FORMEN`, Geometrie (100er-Raster) in
  `SHAPES` in `assets/js/charts.js` — immer beide Seiten pflegen.
- Charts sind handgerollte SVGs (`assets/js/charts.js`). Personen-Akzente
  fix: Person A `#2596ac`, Person B `#c74468`, Gold `#b37e27`
  (Chart-validiert fürs Dark-Band). Spielwiese-Akzent: Violett `#a58bf0`.
- **Motion (`assets/js/motion.js`):** Sendestart-Vorspann (Canvas, einmal pro
  Tag/Gerät, `sflunk_intro`), Karten-Reveal per IntersectionObserver —
  Animationen hängen per CSS an `.reveal-ready .card.is-in`. Chart-Animationen
  NUR über CSS-Klassen (`sf-draw`, `sf-grow`, `cst-line` …), nie über
  SVG-Attribute: `report.js` rastert dieselben SVGs fürs PDF, dort greift
  kein CSS ⇒ Charts erscheinen dort vollständig. Alles respektiert
  `prefers-reduced-motion`.
- **Spielwiese (`assets/js/games.js`):** Spielstände nur im localStorage
  (`sflunk_rubbel`, `sflunk_wer`, `sflunk_sofa`, `sflunk_oracle`,
  `sflunk_xw`, `sflunk_duett`), keine Server-Writes.
- **Sonntagsrätsel (2.1, `lib/Crossword.php`):** freies Kreuzworträtsel,
  Seed `"$sonntag|raetsel|$coupleKey"` ⇒ eine Woche (So–Sa) = ein Rätsel
  (statischer Wochen-Cache im Generator). Regeln: Wörter berühren sich nur an
  Kreuzungen, max. 11×11. Antworten in Kreuzworträtsel-Schreibweise
  (`Crossword::normalize`: Ä→AE, Ö→OE, Ü→UE, ß→SS). Lösungswörter nur aus
  häufigen Buchstaben, sonst findet der Generator keine Felder dafür.
- **Feuerwerk der Gefühle (2.3):** Sektion `feuerwerk` (Seeds
  `|feuerwerk|…`), Texte in `lib/Pyro.php`, Maschine `assets/js/pyro.js`
  (`SFPyro`, WebGL 2, geschlossene Partikelbahnen, `seeded` für stabile
  Bilder), Bühne/Klang/Album `assets/js/show.js` (`SFShow`).
  Der **Gefühlskatalog lebt doppelt**: Schlüssel + Texte in `Pyro::GEFUEHLE`,
  Farbe/Emoji/Name/Effekt in `SFPyro.FEELINGS`. Die Reihenfolge ist Teil des
  Duett-Schlüssels (`x+y`, Album-Stände auf den Geräten!) — neue Gefühle nur
  hinten anhängen, samt aller neuen `DUETTE`.
  `prefers-reduced-motion` ⇒ Standbilder mit „Weiter“, kein WebGL 2 ⇒
  Konfetti (`jubel()` in app.js entscheidet). Silvester: `silvesterWache()` in
  app.js öffnet die Bühne zur letzten Minute, `SFShow.jahreswechsel()` zählt.
- **Spielstände gehören zum Paar:** Schlüssel in `sflunk_rubbel/wer/xw` sind
  `id@coupleKey` (Alt-Schlüssel ohne `@` werden noch gelesen), `sflunk_duett`
  ist `{coupleKey: {duett: datum}}`, `sflunk_ton` gilt pro Gerät. Zugriffe auf
  localStorage immer absichern (`merke`/`gemerkt`) — er kann gesperrt sein.
- **URL-Hash:** `#paar` = heute, `#JJJJ-MM-TT/paar` = Archiv-Tag. Heute steht
  bewusst ohne Datum, sonst öffnet ein Lesezeichen für immer den alten Tag.
- Cache-Busting: Asset-Links in `index.html` tragen `?v=<VERSION>` — bei
  Asset-Änderungen Version in `config.php`, `VERSION` und `index.html` anheben.
- ♈–♓ rendern browserabhängig als Emoji-Kachel oder Textglyphe — die App
  erzwingt Text via U+FE0E (`glyphText()` in app.js).

## Development Commands

```bash
php -S localhost:8018    # im Projektroot; http://localhost:8018
```

- Onboarding zurücksetzen: `rm data/couple.json data/pin.php` (Archiv zusätzlich:
  `rm data/days/*.json`).
- Wissensgraph: `graphify query "<frage>"` für Codebase-Fragen
  (`graphify-out/` ist gitignored, nur lokal); nach Code-Änderungen
  `graphify update .` (AST-only, kostenlos).
- Selbsttest-Muster (Determinismus, Platzhalter-Reste über alle 144 Kombis,
  Kompatibilitäts-Statistik) siehe Git-History bzw. Session-Scratchpad —
  bei Content-/Generator-Änderungen neu durchlaufen lassen.

## Deployment

- Deploy-Skripte: `bash tools/deploy-acc.sh` (ACC) bzw.
  `bash tools/deploy-prod.sh` (PROD). Die Skripte liegen NUR lokal
  (gitignored, `tools/deploy-*.sh`) — sie enthalten private Pfade/URLs
  der Ziel-Synology und gehören nicht ins Repo. In einem frischen Clone
  fehlen sie daher; die konkreten Ziele kennt der Betreiber.

- Eigenständiges Git-Repo (`~/Code/sternenflunk`, GitHub:
  `Bingerminger/sternenflunk`, öffentlich) — KEIN Teil des Mono-Repos,
  normal committen und pushen. Öffentliches Repo: keine privaten
  Infrastruktur-Details (IPs, Mounts, Hostnamen) einchecken.
- Re-Deploys schonen `data/` am Ziel (Stammdaten + eingefrorene Tage
  überleben). Erstdeploy nimmt das `data/`-Gerüst ohne JSONs mit
  (frisches Onboarding am Ziel).
- PROD-Deploy legt vorher ein Backup `…-backup-<TS>` neben dem Zielordner
  an (rsync -rl, SMB-kompatibel) und löscht es wieder, sobald PROD die Prüfung
  besteht (Version, Stammdaten, PIN, heutiger Tag, alle eingefrorenen Tage wie
  im Backup). Sonst bleibt es liegen und das Skript endet mit Exit 1.
  **PROD nur auf ausdrücklichen Wunsch.**
- **Dieses Verzeichnis ist der einzige Entwicklungsort.** Workflow:
  hier entwickeln → `/git-commit-acc` (Commit + Push + ACC) → nach Freigabe
  `/git-commit-prod` (Commit + Push + PROD-Deploy mit Backup). Die beiden
  Skills liegen lokal in `.claude/skills/` (gitignored, enthalten die
  privaten Synology-Ziele).
- **Öffentliche Demo (seit 2.2.0):** https://bingerminger.github.io/sternenflunk/demo/
  — `tools/build-demo.sh` ruft die echte API (Beispielpaar Kim & Alex, 60 Tage
  Archiv) ab und legt die Antworten unter `demo-api/` ab; `app.js` liest im
  Demo-Modus (`data-demo` an `<html>`, `DEMO`/`apiUrl()`) daraus, Speichern
  ist gesperrt. `.github/workflows/pages.yml` baut aus dem neuesten
  Release-Tag (bei Release, täglich 03:17 UTC, von Hand). Neue API-Aktionen
  oder Lesewege müssen auch im Demo-Abzug landen.
- **Releases:** Jede Version hat einen annotierten Tag `vX.Y.Z` und ein
  GitHub-Release mit dem CHANGELOG-Abschnitt als Text (seit 2.1.0; ältere
  Versionen am 31.10.2026 rückwirkend getaggt). `/git-commit-prod` legt beides
  nach grünem PROD-Deploy selbst an (idempotent, nur bei Versionssprung).
  Voraussetzung: Abschnitt `## X.Y.Z — JJJJ-MM-TT` in `CHANGELOG.md` —
  dessen Datum ist das maßgebliche Release-Datum.
- Historie: Sternenflunk hat am 14.07.2026 das alte „Sternenfunk"
  (Hendrik/Nora-Spezialversion) abgelöst — Synology-Ordner
  `horoskop`/`horoskop-acc` damals entfernt. Am 15.07.2026 wurde auch der
  alte Projektordner `~/Code/horoskopgenerator` gelöscht; der Quellcode
  bleibt in der Historie des lokalen Mono-Repos `~/Code` abrufbar
  (`git -C ~/Code log -- horoskopgenerator/`).

## Important Notes

- Datums-Validierung serverseitig (Regex + `checkdate`), Zukunfts-Sperre ist
  Server-Sache — der Client-Kalender ist nur Komfort.
- `data/days/`-Schreiben ist best effort (`@`): ohne Schreibrechte läuft die
  App dank Determinismus trotzdem korrekt. `data/couple.json` und
  `data/pin.php` dagegen MÜSSEN schreibbar sein (sonst 500 mit Klartext-Hinweis beim Setup).
- Kein Auth: Heimnetz-App. Jeder mit Netzzugriff kann via Zahnrad die
  Stammdaten ändern — bewusste Entscheidung, in INSTALL.md dokumentiert.
- Zeitzone: Europe/Berlin, Sonnenzeiten-Standort Leipzig — beides in
  `config.php` konfigurierbar.
- Merkur-Retro-Fenster sind bis 2027 in `lib/Astro.php` hinterlegt — bei
  Gelegenheit um Folgejahre ergänzen.
