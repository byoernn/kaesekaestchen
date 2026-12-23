# Dokumentation

Stand: 23.12.2026

| Datei | Inhalt |
| --- | --- |
| [spiel.md](spiel.md) | Regeln, Formen, Bildschirme, Bedienung, KI, Online-Partien, Daten, Meilensteine, Rätsel |
| [architektur.md](architektur.md) | Architektur des Spiels nach arc42 |
| [schreibregeln.md](schreibregeln.md) | Verweis auf die Schreibregeln in `truegames-core` |

## Offene Punkte


- [ ] Feld auf kleinen Handys: Mini-Karte bei Punktabstand unter 36 px fehlt noch (Zoom und „Zug bestätigen“ unter 28 px sind da).
- [ ] Regeln mit Animationen: M1 zeigt die Regeln nur als Text.
- [ ] Tafel-Modus: Kratzgeräusch (Option, Standard aus) fehlt noch.
- [x] Test-Deploy auf `https://kaesekaestchen.byoernn.workers.dev` über Workers Builds (22.12.2026). Jeder Push auf `main` deployt. Geprüft: Online-E2E mit zwei Browsern (`BASE=… npm run e2e`), KI-Stufe 4 im Durable Object (Antwort höchstens 1 s einschließlich 600 ms Bedenkzeit).
- [x] Anmeldung eingeschaltet (22.12.2026): `truegames-id` läuft, Bindung `ID` und `ID_URL` in `wrangler.toml`, Secrets `SESSION_SECRET` und `TG_SALT` gesetzt. Zum Start nur Passkeys.
- [ ] Auslagern und Wiederherstellen (M5) fehlen noch.
- [ ] Katalog-Eintrag in `truegames-catalog` (Format `truegames.progress` liegt dort seit Commit a8fbcef auf `main`): `web.url` https://kaesekaestchen.byoernn.workers.dev/, `truegamesProgress: true`. Den Eintrag pflegt die Katalog-Session.
- Gespeicherte Partien aus M1 (altes Format) werden beim ersten Start verworfen.
- Die Punkte zu Kern und Anmeldung stehen in `truegames-core/docs/README.md`.
