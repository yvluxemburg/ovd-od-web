# Regressietestrapport

| Nulmeting 2.0 | Uitkomst |
| --- | --- |
| TypeScript, lint en build | Geslaagd. ESLint negeerde lokaal gegenereerde Wrangler-bundels. |
| Unit- en adaptertests | 14 geslaagd. Windows-sandbox blokkeerde de eerste start van esbuild. Herhaling met passende toegang geslaagd. |
| Browser | 50 van de 51 geslaagd. De mobiele Luchtmeetnet-test liep lokaal tegen de suite-time-out bij het aanklikken van het stationsoverzicht. Desktop en tablet slaagden. Deze fout bestond vóór de wijzigingen. |
| Dependency-audit | Geen hoge of kritieke kwetsbaarheid gerapporteerd door de geraadpleegde npm-audit. |
| Representatieve echte bronnen | BRT, PDOK Locatieserver en Open-Meteo leverden gegevens. De omgevingsanalyse gaf complete en gedeeltelijke bronselecties apart aan. PNG-export werkte. Bij drie korte achtlagenproeven bleef de gebruikte JS-heap na garbage collection 10 MB per meting. |

De [Quality Gates](QUALITY-GATES.md) houden fysieke apparaattests, acceptatie van release, test van gepubliceerde rollback en alle verplichte niet-uitgevoerde controles open.

## 3.0-dev

- De lokale controle sloot TypeScript, ESLint, 13 bestaande en nieuwe Vitest-tests en 5 Node-tests af. De tests controleren ook blokkering van een onveilige rollback.
- Een afzonderlijke browserproef op twee builds bevestigde behoud van synthetisch 2.0-incident, logboek, branding en kaartprofiel in DEV. Een bevestigde back-up importeerde hetzelfde toegestane testincident in de aparte productieopslag. Beide serviceworkers en caches bleven naast elkaar werken bij offline herladen.
- In de landschapstest op 844 × 390 bleven inzoomen, uitzoomen en incidentplaatsing bereikbaar.
- De eerste PR-run bracht een dubbelzinnige selector voor het configuratiebestand aan het licht naast de nieuwe back-up. Beide bestanden worden voortaan via hun eigen toegankelijke naam geselecteerd. De bestaande afwijzingstest blijft van kracht.
- GitHub bevestigde workflowmodus, HTTPS, eigenaarreview en branchregels van de nieuwe productiebestemming. Er was geen productie-deployment.

## 3.0.0-dev.4

- De lokale unit- en adaptertests controleerden monstervalidatie, RD, GeoJSON, logboekverwijzingen, back-up en overdracht met openstaande acties. De geconfigureerde productiebuild doorliep controle van het GitHub Pages-pad, het manifest en de service worker.
- De nieuwe browserproef slaagde in desktop-, mobiele en tabletprofielen. De proef klikte een monsterpunt op de kaart aan, verifieerde dat de incidentlocatie intact bleef en controleerde de GeoJSON-download, het logboek, de PDF-afdrukweergave en offline hervatten en exporteren.

## 3.0.0-dev.5

- De archiefproeven gebruiken een synthetische back-up met acties, monster, rapporten en bronmomentopname. Ze controleren terugzoeken, het behoud van de actieve incidentlocatie bij inzage, JSON en de afdrukweergave, en opnieuw bewerken na terugzetten.
- De opslag- en back-upcontroles omvatten een ongeldige archiefdatum, een oude locatieverwijzing naar een gearchiveerd dossier en de bestaande gescheiden DEV- en productieopslag.

## 3.0.0-dev.6

- De unitproeven controleren welke velden uit een bronincident worden gebruikt, wat er gebeurt bij een verwijderd incidenttype en hoe een eerder gemarkeerde locatie bij een gewone registratie beschikbaar blijft.
- De browserproef gebruikt een actief en een gearchiveerd oefenincident. Zij controleert annuleren, hergebruik van de huidige checklist, een afzonderlijke conceptlocatie, formulierbehoud bij het sluiten van het paneel en het aanmaken van een nieuw dossier zonder bestaande registraties over te nemen.

## 3.0.0-dev.7

- De unitproeven controleren kruisende, ongesloten en te ver weg gelegen vlakken, een lijn die de grens kruist, hergebruik van een cirkel en behoud van het vlak in back-up en rapportage.
- De browserproeven gebruiken synthetische bronreacties. Ze controleren treffers binnen de grens, uitsluiting van een treffer binnen het opvraagvenster maar buiten het vlak, zichtbare bronuitval en dezelfde GeoJSON-grens in een bewaarde momentopname.

## 3.0.0-dev.8

- De bronstatustests controleren het tijdstip van een beperkt antwoord, behoud daarvan bij een fout, het negeren van oudere meldingen en het vergeten van status na een bronwissel. Een mislukte WFS-selectie leidt pas tot een nieuwe opvraag wanneer het volgende kaartbeeld een nieuw venster nodig heeft.
- De browsertest gebruikt een geldig leeg PDOK-antwoord gevolgd door HTTP 404. Hij controleert dat het bronnenoverzicht geen PDOK-opvraag maakt, het laatste geslaagde tijdstip toont en de zoektekst buiten het dashboard houdt.

## 3.0.0-dev.9

- Een unitproef controleert dat een lege selectie telt als geslaagde opvraag en dat annuleren de eerder vastgelegde status intact laat.
- De browsertests controleren afzonderlijk de opvraag van WMS-details bij mislukte kaarttegels, ODU-dakdetails, landelijke en regionale waterbeheerbronnen en de deelantwoorden van de waterincidentanalyse. Synthetische antwoorden maken lege selecties, uitval en gegevensbegrenzing reproduceerbaar.

## 3.0.0-dev.10

- De unitproeven controleren herhalen en herstel van tekenhandelingen, een kruisende polygoon en een cirkel die na een straalwijziging als vlak exporteert.
- De browsertest controleert het slepen van een markering, afzonderlijk verwijderen, alle tekeningen wissen, herstel van de geometrie in GeoJSON en behoud van de vaste incidentlocatie. De mobiele en tabletproeven sturen touchgebeurtenissen naar Chromium.

## 3.0.0-dev.11

- Unitproeven controleren formaatherkenning, begrenzing, eenvoudige attributen, vormvalidatie en afwijzing van afwijkende coördinatenstelsels.
- De browsertest opent synthetische GeoJSON-, KML- en GPX-bestanden, controleert objectinformatie, zichtbaarheid, offline GPX-export en behoud van de incidentlocatie. Externe KML-verwijzingen en XML-documenttypen worden afzonderlijk gecontroleerd.

## 3.0.0-dev.12

- Unitproeven controleren een herstelpunt over meerdere profielen, behoud van broninformatie, de bestaande activeringslimiet, beschadigde opslag en uitsluiting van het herstelpunt uit back-ups.
- De browsertest combineert een handmatig kaartprofiel met een automatisch klachtprofiel. Na herladen zonder internet herstelt hij achtergrondkaart, laagvolgorde, zichtbaarheid en dekking, met behoud van favoriet en incidentpunt.

## 3.0.0-dev.13

- De unitproef selecteert enkelvoudige vlakken uit een lokaal bestand en behoudt geometrieën met gaten of meerdere delen voor weergave.
- De browsertest verwerpt een ver weg gelegen vlak, kiest een ander vlak uit hetzelfde bestand en controleert treffers, uitsluitingen en de precieze grens en incidentlocatie in de GeoJSON-uitvoer.

## 3.0.0-dev.14

- De browserproef controleert bevestigen en annuleren, verwijderen vanuit archief en werkvoorraad, behoud van andere dossiers en de kaartmarkering, en opslag na offline herladen.

## 3.0.0-dev.15

- De browserproef controleert resultaten in twee losse deelvlakken, uitsluiting van treffers in een gat en buiten de grens, en behoud van de exacte MultiPolygon-geometrie in GeoJSON.
- Unitproeven controleren vormvalidatie, netto oppervlakte en herstel van de geometrie uit een back-up van een bronmomentopname.

## 3.0.0-dev.26

- De lokale vrijgaveproef met Chromium gebruikt twee afzonderlijk gebouwde productieartifacts en een DEV-build. Een bewust onbereikbaar applicatiebestand houdt de vorige versie actief. Na een geslaagde installatie blijft een uitgesteld paneel in het oude venster offline werken, totdat het laatste productievenster sluit.
- Na update en lokaal terugzetten blijven het synthetische incident, de omschrijving en de logboekregel beschikbaar. DEV en PROD behouden hun eigen caches. De incompatibele terugzetproef wordt door de releasevalidator geblokkeerd.
