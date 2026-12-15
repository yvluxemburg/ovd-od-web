# Changelog

## In ontwikkeling

- Voeg Planologie en omgevingsrecht toe met PDOK-kaartlagen, locatiebevraging, het Omgevingsloket en hergebruik in lokale incidentmomentopnamen en rapportages.

- Voeg Utrechtse SNL-terreinbeheerders toe met kaartvlakken, bronlegenda, interactieve beheerinformatie, zoeken en looptijdfilters.
- Bereken beheeroppervlakten en overlap in de omgevingsanalyse en neem de uitkomsten op in incidentmomentopnamen en rapporten.

## 3.0.0-dev.35

- Voeg maximaal vier lokale PDF-, TXT-, CSV- of JSON-testdocumenten toe aan een incident. Download het oorspronkelijke bestand of neem het mee in een expliciete incidentback-up.
- Standaardrapporten vermelden alleen de bestandsgegevens. Toevoegen en verwijderen krijgen een logregel.

## 3.0.0-dev.34

- Voeg maximaal vier lokale testfoto’s toe aan een incident. De app normaliseert JPEG en PNG, verwijdert oorspronkelijke metadata en legt toevoegen en verwijderen vast in het logboek.
- Download een afzonderlijke JPEG of maak bewust een PDF of importeerbare incidentback-up met foto’s.

## 3.0.0-dev.33

- Bekijk en exporteer de laatste zeven dagen aan historische modeluren op een gekozen locatie. Open officiële waarschuwingen en de neerslagradar rechtstreeks vanuit Weer.

## 3.0.0-dev.32

- Selecteer en markeer geladen kaartobjecten die een gekozen vlak raken. Exporteer de selectie als GeoJSON vanuit Kaarttools.
- Druk een omgevingsanalyse zelfstandig af of bewaar deze via het afdrukvenster als PDF, met bevolkingsschatting, bevindingen en brondekking.

## 3.0.0-dev.31

- Bereken via Kaarttools de overlap van twee kaartvlakken in RD New. Download de overlap als GeoJSON of gebruik die direct als zoekgebied.

## 3.0.0-dev.30

- Omgevingsanalyse bevat automatisch bevolkingscijfers, BAG-locaties per gebruiksdoel, Utrechtse grondwaterzones en ODU-asbestcategorieën. Bronbeperkingen blijven zichtbaar.
- Analyseer en log met één knop bij een lopend incident. De logregel verwijst naar de momentopname met uitsplitsingen, bevolkingscijfers en bronstatussen.

## 3.0.0-dev.29

- Bussen en treinen hebben eigen schuifjes onder Mobiliteit. Achtergrondkaart staat bovenaan en operationele kaartprofielen staan onder Eigen kaartlaag toevoegen.

## 3.0.0-dev.28

- Pas de bestaande grens van een getekend of geïmporteerd zoekgebied rechtstreeks op de kaart aan. Annuleren bewaart het oorspronkelijke gebied en resultaat. Een opgeslagen grenswijziging vraagt om een nieuwe analyse.

## 3.0.0-dev.27

- Maak vanuit een geïmporteerde GPX-, KML- of GeoJSON-route rechtstreeks een AHN-hoogteprofiel. Bij een spoor met losse delen kies je het gewenste deeltraject.

## 3.0.0-dev.26

- De PWA toont wanneer een update klaarstaat en houdt lopende sessies beschikbaar. De vrijgaveproef controleert een onderbroken installatie, een update over meerdere open vensters, offline dossiers en het veilig terugzetten van een compatibele versie.

## 3.0.0-dev.25

- Bevolkingsanalyse met CBS-vierkanten van 100 en 500 meter. Vanuit de kaart en een incident zijn oppervlakte- of BAG-weging, REV-registraties, kaartgebieden, afstandszones en lokale momentopnamen beschikbaar. [Bronnen en beperkingen](docs/POPULATION-ANALYSIS-DATASOURCES.md).

## 3.0.0-dev.24

- Teken een lijn en bekijk het maaiveldprofiel in meters ten opzichte van NAP op basis van het Actueel Hoogtebestand Nederland. De grafiek onderbreekt de lijn waar waarden ontbreken. Het profiel is downloadbaar als CSV met bron en de status per punt.

## 3.0.0-dev.23

- Vergelijk twee PDOK-luchtfotojaargangen op één kaart met een verschuifbare scheidslijn. Sla de vergelijking desgewenst op als kaartbeeld met beide jaargangen en bronvermelding.

## 3.0.0-dev.22

- Kies welke bronnen de omgevingsanalyse bevraagt. De analyse maakt onderscheid tussen bewust overgeslagen bronnen, uitval en zoekopdrachten zonder treffers. Het onderscheid gaat mee in exports en bronmomentopnamen.

## 3.0.0-dev.21

- Stel per incidenttype een analysevoorstel in met afstand, vorm en sectorhoek. Incidentbeeld en Omgevingsanalyse vullen dit voorstel in. De gebruiker kan de keuzes per analyse aanpassen.

## 3.0.0-dev.20

- Toon P2000-meldingen tot 48 uur terug. De provinciekeuze haalt op aanvraag openbare, geolokaliseerde meldingen op, met ruimte voor 120 per provincie. De landelijke live-laag vult geladen provincies aan.

## 3.0.0-dev.19

- Voeg een offline doorzoekbare juridische kennisbank toe bij Informatiebronnen. De vindwijzer bevat uitsluitend officiële links naar wetgeving, het Informatiepunt Leefomgeving, het Omgevingsloket en de Rijksoverheid.

## 3.0.0-dev.18

- Bewaar openbare bronkenmerken van een gekozen kaartobject direct bij een actief testincident. De app voegt een logboekregel toe en neemt de selectie op in rapportages, GeoJSON en lokale back-ups.

## 3.0.0-dev.17

- Tik op de kaart voor kenmerken uit actieve informatielagen. BAG-panden tonen onder meer bouwjaar en gebruiksfunctie. Kadastrale percelen tonen hun geregistreerde oppervlakte, sectie en perceelnummer. Geladen vectorobjecten, lokale kaartbestanden en punten uit de waterincidentanalyse zijn ook aanklikbaar.
- Vectoren die op landelijk zoomniveau bewust worden overgeslagen, laden alsnog zodra je inzoomt.

## 3.0.0-dev.16

- Bewaar de omgevingsanalyse rechtstreeks bij het geselecteerde incident. De bestaande bronmomentopname en logboekregel worden samen toegevoegd en blijven lokaal beschikbaar.

## 3.0.0-dev.15

- Analyseer geïmporteerde vlakken met gaten of meerdere losse delen. De kaart, analyse-export en bronmomentopname gebruiken dezelfde grens.

## 3.0.0-dev.14

- Verwijder een afzonderlijk lokaal testincident vanuit de werkvoorraad of het archief, na bevestiging met incidentnummer en locatie.

## 3.0.0-dev.13

- Kies een enkelvoudig vlak uit een lokaal GeoJSON- of KML-bestand als grens voor de omgevingsanalyse. De analyse gebruikt de bestaande vaste incidentlocatie en neemt de gekozen grens mee in de GeoJSON-uitvoer.

## 3.0.0-dev.12

- Herstel na een kaartprofiel de eerdere achtergrondkaart, laagvolgorde, zichtbaarheid en transparantie. Het lokale herstelpunt blijft beschikbaar na herladen, ook offline.
- Hetzelfde herstelpunt geldt bij automatisch toegepaste incident- en klachtprofielen. Je kunt ook doorgaan met de huidige kaartinstellingen.

## 3.0.0-dev.11

- Open lokale GeoJSON-, KML- en GPX-bestanden via **Kaarttools**. Toon of verberg ze per bestand, zoom naar de inhoud, bekijk objectinformatie en exporteer de geometrie als GeoJSON.
- Bestanden worden lokaal gelezen. KML krijgt de kaartstijl van de app.

## 3.0.0-dev.10

- Bewerk en verwijder kaarttekeningen onder **Kaarttools**. De laatste dertig tekenhandelingen kunnen in dezelfde sessie ongedaan worden gemaakt en opnieuw uitgevoerd.
- Afstands- en oppervlaktemetingen worden na een bewerking opnieuw berekend. Cirkels blijven als polygonen beschikbaar in GeoJSON.

## 3.0.0-dev.9

- Toon bronstatus voor WMS-objectinformatie, ODU-dakdetails, bestuurlijke grenzen, watergezag en de waterincidentanalyse. Een geldige lege selectie wordt apart weergegeven.
- Leg in het implementatierapport vast welke onderdelen in DEV zijn afgerond en welke controles en functies nog openstaan voor stabiel 3.0.

## 3.0.0-dev.8

- Onder **Bronnen** staan de opvraagstatus, het tijdstip en waar gemeten de duur per gevolgde bron. Bij uitval blijft het vorige geslaagde tijdstip zichtbaar.
- De kaart bevraagt een mislukte vectorselectie opnieuw wanneer een ander kaartbeeld nieuwe gegevens nodig heeft of de laag opnieuw wordt ingeschakeld. Een redraw alleen veroorzaakt geen nieuwe poging.

## 3.0.0-dev.7

- Teken een zoekgebied voor de omgevingsanalyse of gebruik een bestaand cirkel- of sectorgebied. Afstanden blijven gekoppeld aan de vastgezette incidentlocatie.
- Bewaar de grens van het onderzochte vlak in de rapportage, GeoJSON en bronmomentopname. Bronuitval en onvolledige resultaten blijven afzonderlijk herkenbaar.

## 3.0.0-dev.6

- Start vanuit een bestaand of gearchiveerd incident een leeg dossier met het ingestelde incidenttype, kaartprofiel en een nieuwe checklist.
- Kies een afzonderlijke conceptlocatie. Het formulier blijft beschikbaar als je het incidentpaneel sluit om de kaart te gebruiken.

## 3.0.0-dev.5

- Doorzoekbare werkvoorraad en archief voor incidenten. Archiveer en hervat een dossier met de bestaande incidentstatus, locatie, dossiergegevens en tijdlijn.
- Raadpleeg en exporteer gearchiveerde dossiers ook offline. Het archiefrapport gebruikt bewaarde bronmomentopnamen. Archiveren en terugzetten zijn zichtbaar in het logboek.

## 3.0.0-dev.4

- Registreer testmonsters per incident met een eigen kaartpunt, WGS84- en RD-coördinaten, tijdstip, omstandigheden, bevindingen en overdrachtsnotitie. Toevoegen en wijzigen komt in het logboek. Exporteer de monsters als CSV of GeoJSON.
- Bouw een bewerkbaar overdrachtsconcept op uit de vastgelegde situatie, openstaande acties, monsterregistraties en de laatste bronmomentopname. Download TXT of gebruik de afdrukweergave voor PDF. Monsters en concept blijven offline beschikbaar.

## 3.0.0-dev.3

- Bewaar bronmomentopnamen bij een incident, met kaartinstellingen, ontvangen modelweer, zoekgebied, brondekking en de dichtstbijzijnde punten per categorie.
- Bekijk een historische opname offline, exporteer deze als JSON of GeoJSON en gebruik haar expliciet in een nieuw SITRAP. Het logboek registreert het vastleggen.

## 3.0.0-dev.2

- Incidentwerkruimte met acties, verantwoordelijke, prioriteit, deadline en afhandeling. Actiewijzigingen krijgen een gekoppelde logboekregel.
- BOB en een bewerkbaar lokaal SITRAP op basis van vastgelegde informatie. Export via TXT of browserafdruk en opname in het bestaande incidentrapport.
- Back-up en herstel nemen de incidentwerkruimte mee. Het bestaande IndexedDB-schema blijft gelijk en oudere builds worden bij rollback als incompatibel behandeld.

## 3.0.0-dev.1

- Herkenbare DEV-build met afzonderlijke productie-PWA, caches en gegevensopslag. De DEV-build opent bestaande 2.0-gegevens.
- Gecontroleerde lokale back-up en import voor instellingen en testregistraties.
- Aparte GitHub Pages-bestemming met handmatige vrijgave van een gecontroleerd artifact en versiebeveiligde rollback.

## Asbestdaken in Utrecht

- Zet de ODU-kaartlaag aan onder Kaartlagen. Tik op een gekleurde dakcontour voor de categorie en adresgegevens uit de bron.

## GRIP-pushmeldingen

- Stel op het apparaat een provincie en minimum GRIP-niveau in. Een aparte geplande Worker bezorgt openbare GRIP-alarmeringen nadat Web Push en de Worker zijn geconfigureerd.

## P2000

- Optionele kaartlaag met openbare meldingen van Zwaailicht.nl. Koppel een melding en de beschikbare bronmeldingen en eenheden aan een lokaal incidentrapport.

## Leesbare omgevingsanalyse

- Analyse en kaart gebruiken dezelfde kleuren per categorie. Open broninformatie, afstand en objectdetails via een kaartpunt of de resultatenlijst.

## Vaste incidentlocatie

- Zet een incidentlocatie vast met de zwevende kaartknop. De kaartselectie en de opgeslagen locatie van het incident kunnen onafhankelijk worden gebruikt.
- De omgevingsanalyse en het bijbehorende windmodel gebruiken de vastgezette incidentlocatie als onderzoekspunt.

## Waterincidentanalyse

- Toon bij ketenpartners automatisch het bevoegde gezag voor een directe lozing wanneer de gekozen locatie op een geregistreerd watervlak ligt.
- Zoek vanuit de kaart of een incident naar waterobjecten, gemalen, stuwen, sluizen, duikers en meetpunten. Bekijk de geregistreerde objectbeheerder en het territoriale waterschap.
- Markeer resultaten op de kaart. Zoek opnieuw vanaf het dichtstbijzijnde punt van een gevonden waterobject.

## Utrechtse kaartbronnen

- Vier openbare WMS-lagen van Provincie Utrecht met bronmetadata en uitleg over dekking of peiljaar.
- Officiële ODU-kaarten en het bodemloket bereikbaar via Informatiebronnen.

## 2.0.0

- Eerste zelfstandige responsive webversie met kaart, GPS, coördinaten, laagcatalogus en teken- en meetgereedschap.
- Lokale demonstratieregistratie voor incidenten, klachten en logboeken met correctieregels.
- Meteorologische locatieopvraag met verwachtingstijdlijn, begrensde omgevingsanalyse en indicatieve aandachtsgebieden.
- Organisatieconfiguratie, gegevensuitwisseling, rapportage, installatie en offline applicatieschil.
- GitHub Actions-controles, statische Pages-publicatieworkflow en documentatie.
