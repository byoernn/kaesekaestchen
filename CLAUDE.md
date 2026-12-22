# Hinweise für Claude

- Antworte auf Deutsch.
- Doku nach arc42 auf Deutsch, Schreibregeln in `truegames-core/docs/schreibregeln.md`. Spiel: `docs/spiel.md`. Architektur: `docs/architektur.md`.
- Kern, Anmeldung und Protokoll kommen aus `byoernn/truegames-core`. Spielregeln gehören nie in den Kern.
- Committen, pushen und Cloudflare ändern nur auf ausdrückliche Anweisung des Inhabers. Geheimnisse nie ins Repo.
- Status: M1 fertig (Regeln, Formen, Spielfeld, Formeditor, Texte de/en). Nächster Schritt M2 braucht `truegames-core` v0.1.
- Tests: `npm test` und `npm run e2e` müssen vor jedem Commit grün sein.
- Im Code steht kein sichtbarer Text: alles über `src/i18n/*.json`.
