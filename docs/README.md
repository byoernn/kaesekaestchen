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
- [ ] Tag `v0.1.0` in `truegames-core` anlegen (Commit `99b34b9`). Danach die Abhängigkeit auf `#v0.1.0` umstellen.
- [ ] Deploy später: Workers Builds braucht Lesezugriff auf das private `truegames-core` (oder der Kern wird öffentlich).
- Gespeicherte Partien aus M1 (altes Format) werden beim ersten Start verworfen.
- Die Punkte zu Kern und Anmeldung stehen in `truegames-core/docs/README.md`.
