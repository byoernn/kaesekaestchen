# Dokumentation

Stand: 22.12.2026

| Datei | Inhalt |
| --- | --- |
| [spiel.md](spiel.md) | Regeln, Formen, Bildschirme, Bedienung, KI, Online-Partien, Daten, Meilensteine, Rätsel |
| [architektur.md](architektur.md) | Architektur des Spiels nach arc42 |
| [schreibregeln.md](schreibregeln.md) | Verweis auf die Schreibregeln in `truegames-core` |

## Offene Punkte

- [ ] Erfolge für die TrueGames-App (`truegames.progress`: `ki_1` bis `ki_4`, `doppelkreuz` usw.) schreibt das Spiel noch nicht.

- [ ] Feld auf kleinen Handys: Mini-Karte bei Punktabstand unter 36 px fehlt noch (Zoom und „Zug bestätigen“ unter 28 px sind da).
- [ ] Regeln mit Animationen: M1 zeigt die Regeln nur als Text.
- [ ] Tafel-Modus: Kratzgeräusch (Option, Standard aus) fehlt noch.
- [ ] Test-Deploy auf `kaesekaestchen.byoernn.workers.dev`: wartet auf die Freigabe des Inhabers. Workers Builds braucht Lesezugriff auf das private `truegames-core` (oder der Kern wird öffentlich). Alternative: Deploy mit `wrangler deploy` aus einer Session mit API-Token.
- [ ] Online-Revanche, „Meine Partien“ über Geräte und Anmeldung folgen mit M3a und M5.
- [ ] Online zeigt die Statuszeile „{Name} ist dran“ auch für den eigenen Sitz; „Du bist dran“ wäre klarer.
- Gespeicherte Partien aus M1 (altes Format) werden beim ersten Start verworfen.
- Die Punkte zu Kern und Anmeldung stehen in `truegames-core/docs/README.md`.
