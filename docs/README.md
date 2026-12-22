# Dokumentation

Stand: 22.12.2026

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
- [ ] Anmeldung einschalten, sobald `truegames-id` läuft (Inhaber, `truegames-core/docs/betrieb.md`, Kapitel 3): in `wrangler.toml` `ID_URL` und die Service-Bindung `ID` ergänzen, Secret `SESSION_SECRET` setzen. Vorher würde der Deploy an der fehlenden Bindung scheitern.
- [ ] Auslagern und Wiederherstellen (M5) fehlen noch.
- [ ] Secret `TG_SALT` im Cloudflare-Dashboard setzen (Worker `kaesekaestchen` → Settings → Variables and Secrets, Typ Secret, Zufallswert ab 32 Zeichen). Ohne Secret ist der Adress-Hash umkehrbar.
- [ ] Katalog-Eintrag in `truegames-catalog` (Format `truegames.progress` liegt dort seit Commit a8fbcef auf `main`): `web.url` https://kaesekaestchen.byoernn.workers.dev/, `truegamesProgress: true`. Den Eintrag pflegt die Katalog-Session.
- Gespeicherte Partien aus M1 (altes Format) werden beim ersten Start verworfen.
- Die Punkte zu Kern und Anmeldung stehen in `truegames-core/docs/README.md`.
