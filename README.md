# Klausurenkiller

Installierbare Web-App für die Prüfungszeit: Prüfungen eintragen, die App verteilt den Lernstoff auf die Tage bis dahin und rechnet bei jeder Änderung neu. Läuft ohne Internet, die Daten liegen am eigenen Gerät. Wer sich anmeldet, gleicht sie zusätzlich über ein Konto (Firebase) zwischen Geräten ab.

Funktionen: Schwierigkeit (bestimmt die Lernstunden) und Wichtigkeit (wer bei Zeitnot zuerst drankommt), Vorschau mit Überschneidungen und fehlenden Stunden vor dem Speichern, Tagesansicht mit Timer, Wochenplan, Themen mit Kurzwiederholungen, freie Tage und Termine, mehrere Gruppenarbeiten, Sicherung und Einspielen, hell und dunkel.

Dieses Repository ist öffentlich und enthält nur Programmcode und erfundene Testdaten, niemals echte Prüfungen, Termine, Namen oder Sicherungen.

## Prüfen

    node tests/check.mjs          # Dateiliste, eigene Namen, Knöpfe, Kontraste
    node tests/plan.mjs           # Planung, auch mit 250 zufälligen Prüfungsphasen
    node tests/app.mjs            # Durchlauf im Handy-Format (Playwright)
    node tests/sync.mjs           # zwei Geräte mit nachgebautem Online-Speicher (Playwright)

## Aufbau

- `js/plan.js`: Planlogik ohne Oberfläche
- `js/state.js`: der ganze Stand, seine Datensätze, Sicherung und Übernahme aus der alten Version
- `js/store.js`: einziger Zugang zum Speicher (IndexedDB `klausurenkiller`)
- `js/cloud.js`: Zugang zum Online-Speicher, `js/sync.js`: Ablauf des Abgleichs
- `js/core.js`: Gemeinsames für alle Ansichten, `js/app.js`: Start und Aktionen
- `js/views.js`: Heute, Plan, Fächer, Projekt; `js/exam.js`: Prüfung eintragen mit Vorschau; `js/settings.js`: Einstellungen und Konto
- `js/version.js`: Versionsnummer, bei jeder Veröffentlichung erhöhen

## Schriften

Figtree, Kaushan Script und Patrick Hand, jeweils SIL Open Font License 1.1 (siehe `fonts/LICENSES.txt`).
