# OvD-OD 3.0 · implementatiestatus

| Fase | Status | Resultaat |
| --- | --- | --- |
| 0 · Inventarisatie | Geïmplementeerd, aanvullende acceptatie open | [Nulmeting](OVD-2.0-BASELINE.md), [gap-analyse](OVD-3.0-GAP-ANALYSIS.md), [functionaliteitenregister](FUNCTIONALITY-REGISTER.md). |
| 1 · Omgevingen | Geïmplementeerd, echte productie-uitvoering open | DEV- en PROD-builds, geïsoleerde normale browseropslag, herkenbare PWA’s en aparte productierepository. Kandidaat, handmatige publicatie en rollback voorbereid. |
| 2 · Fundament | Gedeeltelijk geïmplementeerd | Getypeerde buildconfiguratie en gecontroleerde lokale uitwisseling. OpenLayers, kaartcontext en bestaande domeinmodules hergebruikt. |
| 3 · GIS | Gedeeltelijk geïmplementeerd | Meten, tekenen en bestaande uitvoer behouden. Tekeningen kunnen worden bewerkt met herstelgeschiedenis. GeoJSON, KML en GPX openen als lokale kaartlagen. Historische PDOK-luchtfoto’s zijn vergelijkbaar. Getekende en geïmporteerde lijnen ondersteunen een AHN-hoogteprofiel met CSV. |
| 4 · Analyse | Gedeeltelijk geïmplementeerd | Wind, water, REV, OV en P2000 blijven bruikbaar. De omgevingsanalyse ondersteunt een zelfgetekend vlak en hergebruikte cirkel- of sectorgebieden. De CBS-bevolkingsanalyse en juridische kennisbank zijn beschikbaar. Verdere officiële bronuitbreiding staat open. |
| 5 · Incidentmanagement | Gedeeltelijk geïmplementeerd | Acties, BOB, SITRAP, bronmomentopnamen, monsterneming, overdracht, lokale testfoto’s, een doorzoekbaar incidentarchief en hergebruik van het typeprofiel. Afzonderlijke lokale testdossiers zijn na bevestiging verwijderbaar. Algemene bestandsbijlagen staan open. |
| 6–8 · Kwaliteit en release | Gedeeltelijk geïmplementeerd | Sessieoverzicht voor kaartlagen, analyses, objectopvragen en andere gevolgde bronnen. Fysieke apparaten, prestatievergelijking, herstelscenario’s, organisatieacceptatie en volledige release candidate blijven open. |

De kaartengine, bronintegraties en applicatiecodebase zijn hergebruikt. De analyse gebruikt de al vergrendelde Turf-module voor lijnsnijpunten nu als directe afhankelijkheid. De bestaande opslag is leesbaar onder hetzelfde DEV-adres. De wijzigingen zijn voor de ontwikkelomgeving. Vertrouwelijke dossiers en geparkeerde pushdienst blijven buiten deze uitrol.

## Afgerond in de ontwikkelversie

- **Bevolkingsanalyse.** Aanklikbare CBS-rasterkaarten, RD-intersecties, BAG-weging met terugval, REV-gegevens, geometrische scenario’s en lokale momentopnamen. Zie [testdekking](POPULATION-ANALYSIS-TESTREPORT.md) en [beschikbare bronnen](POPULATION-ANALYSIS-DATASOURCES.md).

- **Fundament en publicatie.** Eén codebase, een herkenbare DEV-PWA op GitHub Pages, aparte productie-PWA en -repository, eigen opslagnamen en service-workerscopes, een handmatig vrijgaveproces en rollbackcontroles. De twee PWA’s en uitwisseling via een expliciete lokale back-up zijn in de browser getest.
- **Kaart en locatie.** OpenLayers, bestaande kaartlagen en profielen, adreszoeken tijdens het typen, GPS, vaste incidentlocatie, RD/WGS84, objectinformatie, meten, tekenen en bestaande kaart- en bestandsuitvoer. Tekeningen en vrije aandachtsvlakken kunnen in dezelfde sessie worden bewerkt, verwijderd en teruggezet.
- **Operationele analyse.** Groepering en aanklikbare resultaten, cirkels, windsectoren en getekende en geïmporteerde zoekgebieden. Geïmporteerde vlakken kunnen gaten en losse delen bevatten. Modelwind, bestuurlijke locatieanalyse, waterbeheer, REV, live OV en openbare P2000 gebruiken de beschikbare koppelingen.
- **Incidentwerk.** Lokale registratie en logboek, acties en BOB, bewerkbaar SITRAP en overdracht, bronmomentopnamen, monsterneming, archief, hergebruik van incidenttypen als sjabloon en bestaande rapportage- en exportmogelijkheden. Een afgeronde omgevingsanalyse is rechtstreeks vanuit het resultaat vast te leggen bij het actieve dossier op de kaart.
- **Bronstatus.** Sessieoverzicht met de uitkomst en zo mogelijk opvraagduur voor kaarten, adreszoeken, weer, lucht, OV en P2000. Ook WMS-objectinformatie, ODU-dakdetails, omgevingsanalyse, bestuurlijke locatieanalyse, watergezag en waterincidentanalyse staan in dit overzicht. Geannuleerde opvragen tellen niet mee. De status blijft in de geopende appinstantie en start opnieuw bij herladen.
- **PWA-updates.** De app meldt een gereedstaande update, zodat een gebruiker lopend werk kan afronden. De vrijgaveworkflow kan op het exacte productieartifact lokaal een update, installatieprobleem en compatibele rollback testen. Een proefrun kan zonder vrijgeefbare prerelease worden uitgevoerd.
- **Herstel na kaartprofielen.** Handmatige kaartprofielen en automatische incident- en klachtprofielen gebruiken één lokaal herstelpunt. Achtergrondkaart, laagvolgorde, zichtbaarheid en dekking zijn ook na offline herladen herstelbaar.

## Nog te doen voor stabiel 3.0

1. **GIS en locatiecontext.** Onderzoeksgrenzen, gebiedsoverlap en ruimtelijke selectie met export van geladen vectorobjecten zijn beschikbaar. Verdere GIS-uitbreiding, waaronder GeoTIFF en bredere bronondersteuning, blijft open.
2. **Operationele profielen en analyses.** Incidenttypen ondersteunen een eigen analysevoorstel en een gebruiker kan per omgevingsanalyse kiezen welke bronnen worden bevraagd. Verder staan uitgebreidere profielinstellingen, bredere bron- en objectdekking en verschillende bronselecties per deel binnen één samengesteld gebied open. Afzonderlijke toetsen voor grensgevallen van geometrieën en overlappende datasets.
3. **Bronuitbreiding.** De juridische kennisbank is beschikbaar met officiële bronnen en verificatiedata. Historisch modelweer van zeven dagen is beschikbaar per locatie. Officiële waarschuwingen en radar openen bij het KNMI. Rechtstreekse in-app verwerking van deze bronnen en stroomafwaartse analyse blijven afhankelijk van bruikbare en verifieerbare bronontsluiting.
4. **Incidentmanagement en uitvoer.** Een zelfstandig omgevingsrapport is afdrukbaar. Lokale JPEG- en PNG-testfoto’s zijn als verkleinde kopieën beschikbaar in het incident, in een bewuste PDF-export en in een importeerbare back-up. Algemene bestandsbijlagen, verdere rapportageformaten en overdrachtsacceptatie met gebruikers staan open.
5. **Betrouwbaarheid en gebruik.** Resterende broncontrole, bijvoorbeeld inzicht in alternatieven en langdurige storingshistorie. Herhaalde prestatiemetingen en stresstests, visuele en operationele acceptatie, fysieke PWA-tests en gegevensherstel na onderbreking.
6. **Kandidaat, vrijgave en herstel.** Volledige acceptatie van het exacte productieartifact, release-notities, proef van de productiepublicatie en -rollback, en expliciete vrijgave door de eigenaar.

Gevoelige dossiers vereisen passende organisatorische goedkeuring, isolatie en beveiliging. De openbare PWA is ingericht voor openbare informatie en lokale demonstratie. De pushdienst blijft geparkeerd.

Gebruik voor release de [Quality Gates](QUALITY-GATES.md), [teststatus](REGRESSION-TEST-REPORT.md) en [bekende beperkingen](KNOWN-LIMITATIONS.md).
