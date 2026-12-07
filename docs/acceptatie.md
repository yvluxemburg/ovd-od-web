# Acceptatie

## Uitgevoerd

| Controle | Uitkomst |
| --- | --- |
| TypeScript en ESLint | Geslaagd in de lokale Windows-omgeving. |
| Unit-tests | Zes controles op RD/WGS84, windrichting, gebiedsgeometrie, configuratievalidatie, CSV en meteorologische veroudering. |
| Browseracceptatie | Negen Playwright-tests op Edge/Chromium voor desktop, mobiel en tablet. Geteste scenario’s omvatten adresresultaat, GPS met browseremulatie, kaartlagen, incident, klacht, logboek, meteorologie, afdrukrapport, JSON-configuratie en offline herladen met een nieuwe logboekregel. Externe testantwoorden zijn gemodelleerde fixtures. |
| Openbare bronnen in browser | Productiebundel onder `/ovd-od/`, echte BRT-tegels, PDOK-adresresultaat, modelgegevens Open-Meteo, omgevingsanalyse en kaart-PNG-download. |
| Bereikbaarheid bronnen | Representatieve capabilities-, tegel- en featureverzoeken met CORS-controle. Zie [bronnen](bronnen.md). |
| Korte achtlagenproef | Acht informatielagen geactiveerd. Zoom en herhaald schakelen van een laag bleven reageren. De drie eindmetingen van de JavaScript-heap na garbage collection waren 10, 10 en 11 MB. Deze steekproef omvatte geen duur- of GPU-geheugenmeting. |
| Statisch subpad | Manifest, serviceworker en gehashte assets werden vanuit een lokale Pages-achtige subdirectory geladen en opnieuw geopend zonder verbinding. |

## Resterende acceptatie

- Geen publieke GitHub Pages-deployment uitgevoerd. De workflow en artifacts zijn voorbereid, maar een repository en Pages-omgeving zijn nodig voor de publieke acceptatie.
- Mobiele tests gebruikten touch- en schermemulatie. Fysieke apparaten, iOS/Safari of WebKit, Android-installaties, macOS, achtergrondvolging en langdurige veldinzet vereisen afzonderlijke tests.
- Browseracceptatie controleert het rapportdocument. PDF-opmaak kan per browser en printerinstellingen verschillen. De daadwerkelijke PDF-uitvoer hangt af van de afdrukfunctie van het apparaat.
- De steekproef bestrijkt aanwezige bronnen, geen garantie over volledigheid, toekomstige endpointwijzigingen of gebruik op elk kaartzoomniveau. Hydrologische detailvlakken kunnen de ingestelde responslimiet overschrijden. De analyse probeert dan een kleinere selectie en markeert die als deelresultaat.
- Bronbereik, hergebruik, categorieën zonder gevalideerde directe API en verschillen met een toekomstige operationele registratie staan in [bronnen](bronnen.md), [migratie](migratie.md) en [beveiliging](../SECURITY.md).
