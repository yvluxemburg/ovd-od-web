# Rollback

Start **Rollback production release** in de productierepository met een eerder succesvol gepubliceerde stabiele versie. De workflow verifieert de oorspronkelijke attestatie en vergelijkt de checksum met de eerdere release in productie. De vorige versie moet ouder zijn en exact hetzelfde IndexedDB-schema en dezelfde compatibiliteitsindicator hebben. Afwijkingen blokkeren de uitrol. Dezelfde eigenaarreview als bij vrijgave geldt.

Verhoog `rollbackCompatibility` in de bron bij gewijzigde schrijfbewerkingen die oudere versies niet kunnen verwerken. Herstel dan via een forward fix of gecontroleerde back-up. Geen automatische downgrade van browsergegevens. De beslislogica kan lokaal worden getest met `node --test tests/release.test.mjs`. De daadwerkelijke productie-rollback volgt pas nadat twee versies zijn vrijgegeven.

`node scripts/test-release-update.mjs <kandidaat> <ouder-testartifact> <dev-artifact>` wisselt afzonderlijke builds op een lokale website. De controle gebruikt synthetische registraties en test een onvolledige installatie, het wachten op het sluiten van een tweede venster, offline heropenen, cache-isolatie en behoud van het dossier na lokaal terugzetten. Het oudere testartifact wordt uit dezelfde broncode gebouwd en staat los van de 2.0-migratieproef.
