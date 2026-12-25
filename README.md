# Käsekästchen

Das klassische Stift-und-Papier-Spiel in Karopapier-Optik, für beliebig viele Personen auf frei geformten Feldern. Lokal an einem Gerät gegen Freunde oder vier KI-Stufen, online per Link oder Code. Läuft offline als Web-App und in der TrueGames-App.

Status: Version 0.6.0 (Anmeldung über truegames-id vorbereitet, Rand vorgezeichnet): lokal mit Sitzen „Hier“ und „KI“ (vier Stufen, im Web Worker), online mit Sitzen „Einladen“ über einen Einladungslink (Gast-Sitze, Kern v0.2.0). Läuft auf https://kaesekaestchen.byoernn.workers.dev (Workers Builds, Deploy bei jedem Push auf `main`).

## Starten

```sh
npm test        # Regeln, Formen, Texte (node --test)
npm start       # Entwicklungs-Server auf http://localhost:8080/
npm run e2e     # Browser-Test mit Playwright
```

Einzige Abhängigkeit ist `truegames-core` (öffentliches Repo, per Tag festgelegt). Kein Build-Schritt: Der Entwicklungs-Server liefert `public/` als Wurzel, `src/` unter `/src` und den Kern unter `/vendor/truegames-core` aus.

- Online-Teil: [truegames-core](https://github.com/byoernn/truegames-core)
- Doku: [docs/README.md](docs/README.md)

## Lizenz

© 2026 byoernn. Der Code und die eigenen Inhalte stehen unter der [GNU General Public License 3.0](LICENSE). Ausgenommen ist die Schrift Patrick Hand in `public/fonts/`: SIL Open Font License 1.1.
