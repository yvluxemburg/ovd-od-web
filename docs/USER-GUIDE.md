# Gebruikershandleiding

Gebruik de [bestaande kaart- en incidenthandleiding](gebruik.md) voor GPS, zoeken, kaartlagen, incidentlocatie, logboek, analyse en rapportage. [Beheerdershandleiding](beheer.md).

**DEVELOPMENT** in de kop toont welke proefbuild je gebruikt. Exporteer onder **Beheer → Lokale back-up** desgewenst instellingen en testregistraties. Open de doelomgeving, kies het bestand, controleer de telling en klik **Back-up toepassen**. Vink de optie voor instellingen alleen aan als je de doelconfiguratie bewust wilt vervangen.

## Kaartlagen

Kies bovenaan de achtergrondkaart. Onder **Mobiliteit** zet je **Bussen** en **Treinen** afzonderlijk aan. Daar vind je ook de uitklapbare instellingen en bronnen van de OV-datadienst. **Operationele kaartprofielen** staat onderaan, direct onder **Eigen kaartlaag toevoegen**.

## Omgevingsanalyse

Open **Kaarttools → Gebiedsoverlap** om twee vlakken te combineren. Kies bijvoorbeeld een aandachtsgebied, een getekend vlak of een geïmporteerde contour. **Overlap berekenen** toont de gedeelde oppervlakte. Download de uitkomst als GeoJSON of kies **Gebruik overlap als zoekgebied** bij een vastgezette incidentlocatie. Een gedeelde rand heeft geen oppervlakte. Kaartbestanden en de uitkomst blijven lokaal.

Open **Kaarttools → Objecten selecteren in een gebied** voor geladen objecten in zichtbare vectorlagen en lokale kaartbestanden. Kies een vlak en selecteer de objecten. De kaart markeert de treffers; je kunt erheen zoomen of de volledige objectgeometrieën als GeoJSON bewaren. Voor een bredere bronbevraging gebruik je de Omgevingsanalyse.

Zet de incidentlocatie vast en open **Omgevingsanalyse**. Kies de zoekafstand of het zoekgebied en start de analyse. Het overzicht groepeert bevolking, kwetsbare locaties, risico’s, leefomgeving, bebouwing en asbest. De BAG-telling betreft unieke locaties in gebruik. Eén locatie kan bij meerdere gebruiksdoelen voorkomen. De asbestkaart toont verdenkingen in Utrecht. **Brondekking en beperkingen** toont welke bronnen zijn bevraagd, deelresultaten gaven of alleen kaartbeeld bieden.

Kies **Omgevingsanalyse afdrukken / PDF** voor een zelfstandig tekstoverzicht met de zoekgrens of -afstand, de bevolkingscijfers, uitsplitsingen en bronstatussen. Via het afdrukvenster van de browser kun je het rapport als PDF opslaan.

Bij een lopend incident gebruikt **Analyseer en log bij incident** het ingestelde zoekgebied en bewaart de uitkomst direct lokaal. Een al uitgevoerde analyse kun je bewaren met **Analyse bewaren bij incident**. De logregel bevat de bevindingen. Onder **Werkruimte → Momentopnamen** staan de bevolkingscijfers, uitsplitsingen, brondekking en maximaal twaalf kaartpunten per categorie. Voor alle ontvangen objecten gebruik je de analyse-export.

Open **Kaartlagen → Natuur en landschap → Terreinbeheerders** voor Utrechtse SNL-beheergebieden. Tik op een vlak voor de beheerder, het natuurbeheertype en de looptijd. Zoek met `beheerder: naam` in de bestaande zoekbalk. De omgevingsanalyse toont het oppervlak per beheerder binnen het zoekgebied en vermeldt meerdere registraties op de incidentlocatie. [Handleiding en beperkingen](TERRAIN-MANAGEMENT.md).

## Weer

Open onder **Weer** de officiële waarschuwingen of radar bij het KNMI. Onder **Historisch modelweer** kies je na het ophalen een voltooid uur van de afgelopen zeven dagen voor de geselecteerde locatie. De app geeft aan hoeveel bruikbare modeluren ontvangen zijn. Je kunt de reeks lokaal exporteren als CSV.

## Incidentwerkruimte

Onder **Werkruimte → Foto’s** voeg je maximaal vier JPEG- of PNG-testbeelden toe. Kies een titel en bewaar de foto. De app maakt een kleine JPEG zonder oorspronkelijke metadata. De foto blijft offline beschikbaar. Toevoegen en verwijderen krijgen een logregel. Gebruik uitsluitend testbeelden zonder personen of vertrouwelijke informatie.

Download een JPEG vanuit de fotolijst. Onder **Rapportage** kun je kiezen voor een afdrukrapport met testfoto’s of een afzonderlijke, importeerbare incidentback-up met foto’s. Gewone incidentrapporten bevatten alleen fotometadata. De volledige lokale back-up bevat ook de foto’s.

Onder **Werkruimte → Documenten** bewaar je maximaal vier PDF-, TXT-, CSV- of JSON-testbestanden van elk maximaal 500 kB. Gebruik **Download document** om het oorspronkelijke bestand terug te krijgen. Het document blijft beschikbaar na offline herladen. Rapporten vermelden de bestanden. Voor overdracht naar een andere browser gebruik je **Incidentback-up met bijlagen** of de volledige lokale back-up.

Open een incident en kies **Werkruimte**. Leg onder **Acties** een actie vast met een verantwoordelijke organisatie of functie, prioriteit en eventueel een deadline. Aanmaken, wijzigen, afronden en heropenen worden gekoppeld aan het bestaande logboek. Het actie-CSV bevat ook afgeronde acties.

Onder **BOB** leg je feiten, aannames, onzekerheden, oordeel en advies apart vast. Waarnemingen en besluiten komen uit dezelfde gegevens als het bestaande incidentformulier. Onder **SITRAP** maak je daarvan een aanpasbaar concept met de openstaande acties en beschikbare, bijpassende weer- en analysecontext. De tekst wordt lokaal bewaard. Controleer en bewerk hem voor overdracht. Een volgende opbouw vraagt bevestiging en vervangt het bestaande concept. Deel uitsluitend toegestane gegevens via TXT of browserafdruk.

### Bronmomentopnamen

Actualiseer desgewenst eerst het **Incidentbeeld**. Kies daarna **Werkruimte → Momentopnamen** en **Momentopname vastleggen**. De opname bewaart de locatie, kaartinstellingen, het beschikbare modelweer en de omgevingsanalyse van dat moment. Een ontbrekende bron blijft herkenbaar. Het vastleggen vraagt geen bronnen opnieuw op.

Bekijk een opname via **Opgeslagen momentopname** of download JSON of GeoJSON. GeoJSON bevat het oorspronkelijke onderzoeksgebied en maximaal twaalf nabije kaartpunten per categorie. In **SITRAP** kun je een opgeslagen bronmomentopname kiezen voordat je een nieuw concept opstelt. De historische bron en het tijdstip staan dan in de concepttekst.

### Monsterneming en overdracht

Selecteer desgewenst eerst een monsterlocatie op de kaart. Open **Werkruimte → Monsters → Nieuw monster** en kies **Gebruik geselecteerde kaartlocatie**, of voer WGS84- of RD-coördinaten in. Vul een uniek monsternummer, type en tijdstip in. Een blauw zeshoekig punt met **M** verschijnt op de kaart. Tik op het punt voor de registratie of open het monster in de lijst en kies **Op kaart**. Het vastzetten van een monster verandert de incidentlocatie niet. Gebruik CSV voor een tabel en GeoJSON voor de kaartpunten.

Kies **Werkruimte → Overdracht** en **Overdrachtsconcept opstellen**. Controleer en bewerk de voorgestelde tekst, bijvoorbeeld met afspraken over wie het incident overneemt. Download TXT of kies **Overdracht afdrukken / PDF**. Bij wijzigingen in acties of monsters blijft het eerdere concept beschikbaar tot je het zelf aanpast of opnieuw opbouwt. De werkruimte en exports zijn bedoeld voor testgegevens.

### Incident archiveren en hervatten

Open het incident en kies **Dossierbeheer → Incident archiveren**. Je vindt het dossier daarna onder **Incidenten → Archief**. Zoek op incidentnummer, type, status, datum, locatie of omschrijving. In het archief kun je het dossier raadplegen en exporteren. Bronmomentopnamen blijven beschikbaar voor het archiefrapport.

Kies **Terug naar werkvoorraad** om het incident weer te bewerken en de incidentlocatie op de kaart te activeren. Pas desgewenst de operationele status aan onder **Gegevens**. De verplaatsingen staan in het logboek en kunnen ook offline.

### Incident als sjabloon gebruiken

Open een incident uit de werkvoorraad of het archief en kies **Dossierbeheer → Gebruik als sjabloon**. Het huidige profiel van dat incidenttype bepaalt de kaartlagen en checklist. Alle stappen uit het huidige profiel beginnen open. Als het type uit de instellingen is verwijderd, kies je een ander type in het formulier.

Kies **Kies locatie op de kaart**. Tik een kaartpunt aan, of bevestig een opnieuw geselecteerd adres, coördinaat of GPS-punt. De app toont dit als conceptlocatie. Vul de nieuwe dossiergegevens in en kies **Incident registreren**. Met **Concept annuleren** keer je terug naar het bronincident. Het concept blijft binnen de appsessie beschikbaar als je het paneel sluit of tussen functies wisselt.

### Een testincident verwijderen

Open het dossier vanuit de werkvoorraad of het archief. Kies **Dossierbeheer → Incident verwijderen** en controleer nummer en locatie in de bevestiging. Daarmee verwijder je het lokale dossier met zijn logboek, acties, monsters en momentopnamen. Gebruik **Incident archiveren** als je het dossier later nog wilt raadplegen. Eerder gedownloade bestanden beheer je afzonderlijk op je apparaat.

### Omgevingsanalyse binnen een getekend zoekgebied

Zet eerst de incidentlocatie vast. Open **Omgevingsanalyse** en kies bij **Analysevorm** voor **Zelfgetekend zoekgebied**. Kies **Teken zoekgebied op kaart**, tik de hoekpunten aan en rond af met een dubbeltik. Kies daarna **Omgeving analyseren**. Voor een bestaande cirkel of sector kun je onder **Gebieden** ook **Gebruik als zoekgebied** kiezen.

De resultaten bevatten objecten binnen of met een overlap met het vlak. Bij wegen en vlakken loopt de afstand van de incidentlocatie tot het getoonde kaartpunt. Bekijk **Brondekking en beperkingen** voor deelresultaten en onbereikbare bronnen. Via GeoJSON of een bronmomentopname bewaar je ook de grens van het zoekgebied.

Kies **Zoekgebied bewerken** bij de analysevorm voor een vlak. Bij een bestaand resultaat staat die optie onder **Nieuwe analyse instellen**. Versleep een hoekpunt of versleep een punt op een grenslijn om daar een hoekpunt toe te voegen. Kies **Zoekgebied opslaan** of **Bewerken annuleren**. Een gewijzigde grens vereist een nieuwe analyse. De incidentlocatie, het oorspronkelijke kaartbestand en eerdere bronmomentopnamen behouden hun eigen gegevens.

### Bronstatus raadplegen

Open **Bronnen → Bronstatus in deze sessie**. Open **Kaartlagen** of **Omgevingsanalyse** om de gevolgde opvragen per bron te bekijken. Bij een mislukte opvraag staat, indien bekend, wanneer de bron eerder een bruikbaar antwoord gaf. Bij weer en wind staat ook het modeltijdstip. Tijdens uitval van je internetverbinding blijft het overzicht vanuit dezelfde sessie leesbaar.

Kijk in de analyse of module wat binnen het onderzochte gebied is teruggekomen en welke beperkingen gelden. Na herladen begint een nieuwe sessie.

Open na een opvraag ook **Objectinformatie**, **Bestuurlijke locatieanalyse en watergezag** of **Waterincidentanalyse** onder **Bronnen**. Daar zie je per opvraag het verschil tussen een antwoord zonder treffer, een beperkt antwoord en uitval. Bij de kaart kan een informatieve tegel zichtbaar zijn terwijl de objectdetails van dezelfde laag tijdelijk wegvallen.

### Kaarttekeningen aanpassen

Kies **Kaarttools → Tekening bewerken** en tik op je tekening. Versleep een markering of een hoekpunt. Bij een cirkel versleep je het midden of de rand. Een punt toevoegen kan door aan een lijnstuk te slepen. Kies **Klaar** om te stoppen of **Verwijder tekening** om de selectie te wissen.

Met **Ongedaan maken** en **Opnieuw uitvoeren** loop je door maximaal dertig tekenhandelingen binnen de geopende sessie. Ook **Wis tekeningen** is omkeerbaar. Gebruik **GeoJSON** om het resultaat te bewaren. Het vaste incidentpunt en de analysegrens worden via hun eigen bediening bepaald.

### Lokale kaartbestanden openen

Open **Kaarttools → Lokale kaartbestanden** en kies een GeoJSON-, KML- of GPX-bestand. De kaart zoomt naar je bestand. Zet het vinkje uit om de inhoud tijdelijk te verbergen. Gebruik **Toon op kaart** om opnieuw naar het bestand te gaan. Tik op een kaartobject en kies **Objectinformatie** om eenvoudige attributen te zien.

Met **Exporteer als GeoJSON** download je de geometrie en eenvoudige attributen van dat bestand. Via **Verwijder bestand** haal je die laag van de kaart. Kaartbestanden blijven beschikbaar binnen de geopende sessie, ook offline. Zoomen kan bij verbinding kaarttegels van de actieve openbare achtergrondkaart laden.

### Kaartinstellingen herstellen na een profiel

Open **Kaartlagen → Operationele kaartprofielen → Vorige kaartinstellingen herstellen**. Daarmee keer je terug naar de achtergrondkaart, laagvolgorde, zichtbaarheid en transparantie van vóór het eerste toegepaste profiel. Opeenvolgende kaart-, incident- en klachtprofielen delen dit herstelpunt. Het blijft na herladen beschikbaar, ook offline.

Kies **Huidige kaartinstellingen behouden** om met de huidige kaart verder te gaan en het herstelpunt af te sluiten. Favorieten, dossiers en laaggegevens zoals namen en bron-URL’s worden apart beheerd. Nieuw toegevoegde lagen blijven in de bibliotheek. Een verwijderde laag komt bij herstel niet terug.

### Geïmporteerd vlak als zoekgebied gebruiken

Zet de incidentlocatie vast en open een GeoJSON- of KML-bestand met een vlak onder **Kaarttools → Lokale kaartbestanden**. Kies bij meerdere vlakken het gewenste object en tik op **Gebruik als zoekgebied**. De app toont het gekozen vlak en de naam in **Omgevingsanalyse**. Start daar de analyse met **Omgeving analyseren**.

Kies één kaartobject met een vlak of meerdere losse deelvlakken. Het zoekgebied mag gaten bevatten. De app sluit objecten geheel binnen een gat uit en neemt treffers uit elk deelvlak mee. De grens mag samen maximaal tachtig hoekpunten bevatten binnen 20 km van het incident. Afstanden worden bepaald vanaf de vaste incidentlocatie. GeoJSON, CSV en bronmomentopnamen bewaren de volledige grens.
## Gegevens van een kaartobject bekijken

Zet de gewenste informatielaag aan onder **Kaartlagen**, zoom in en tik op het object. **Kaartobjecten op dit punt** groepeert treffers per kaartlaag. Met **BAG-panden** zie je bijvoorbeeld het oorspronkelijke bouwjaar, de pandstatus en het geregistreerde gebruik. Zet **Kadastrale percelen** aan voor de geregistreerde perceeloppervlakte in vierkante meters, sectie en perceelnummer. Bij een overlap kun je gegevens uit meerdere lagen in dezelfde kaart bekijken. Een melding per laag geeft aan wanneer die bron niet reageert.

Bij een actief testincident heeft een object uit de ingebouwde openbare kaartlagen de knop **Bewaar bij incident**. Controleer het incidentnummer op de knop. Onder **Werkruimte → Kaartobjecten** staat de selectie ook offline. Je kunt maximaal 30 objectselecties per dossier bewaren. De app legt de getoonde kenmerken, bron, tijd en het bevraagde kaartpunt vast. GeoJSON bevat dat punt. De brongeometrie wordt niet gekopieerd.

## Juridische kennisbank

Open **Informatiebronnen → Juridische kennisbank**. Zoek op een begrip, afkorting of artikelnummer, bijvoorbeeld **monsterneming**, **Awb 5:18** of **bevoegd gezag**. Filter desgewenst op onderwerp. Bij elke link staat de bron en de datum waarop de verwijzing is gecontroleerd. Bij wetgeving zie je ook de ingangsdatum van de versie die toen is geraadpleegd. Controleer bij de officiële bron de versie voor je peildatum. De vindwijzer is offline leesbaar, de officiële pagina’s vereisen internet.

## P2000 per provincie

Open **P2000**, kies **Toon P2000 op de kaart** en selecteer een provincie. De app laadt maximaal 120 kaartmeldingen tot 48 uur terug, afhankelijk van de brondekking. Het overzicht toont het aantal kaartpunten en meldt wanneer de zoekopdracht onvolledig bleef. Gebruik **Provinciale meldingen bijwerken** voor een nieuwe regionale opvraag. Kies **Heel Nederland** om de landelijke live-laag en de in deze sessie geladen provincies samen te zien. Opgeslagen meldingen in incidentrapporten blijven raadpleegbaar via het dossier.

## Analysevoorstel per incidenttype

Open **Beheer → Incidenttypen**, kies een type en vink **Eigen analysevoorstel gebruiken** aan. Stel een afstand en vorm in. Bij een herkomst- of verspreidingssector stel je ook de openingshoek in. Kies **Instellingen opslaan**. Het incidentbeeld en de omgevingsanalyse vullen het voorstel in voor dat type. Je kunt deze keuzes per analyse aanpassen. De snelle analyse vanuit het incidentbeeld zoekt rondom als er onvoldoende recente modelwind is. Een sector is een indicatief zoekgebied voor eerste beeldvorming.

## Bronnen kiezen voor een omgevingsanalyse

Open in **Omgevingsanalyse** het onderdeel **Bronnen voor analyse kiezen** en vink **Zelf bronnen selecteren** aan. Kies bijvoorbeeld alleen de twee REV-bronnen. Je kunt maximaal acht geconfigureerde vectorbronnen en optioneel OpenStreetMap-voorzieningen kiezen. Bij een herkomstsector bovenwinds gebruikt de app de REV-bron voor risicovolle activiteiten.

De keuze bepaalt welke bronnen de analyse bevraagt. Je bestaande kaartlagen blijven zichtbaar. Controleer in **Brondekking en beperkingen** de bevraagde en overgeslagen bronnen voordat je de resultaten gebruikt. De bronstatus gaat mee in CSV, GeoJSON en bronmomentopnamen.

## Historische luchtfoto’s vergelijken

Open **Kaarttools → Luchtfoto’s vergelijken**. Kies links en rechts een jaargang of de actuele luchtfoto en klik **Vergelijken op de kaart**. Verschuif **Scheidslijn luchtfoto’s** om meer van één jaargang te zien. Je kunt ondertussen zoomen, pannen en kaartobjecten raadplegen. Sluit de vergelijking met het kruisje op de kaart. **Kaartbeeld downloaden** onder Kaarttools neemt de geselecteerde jaargangen, scheidslijn en bronvermelding mee als beide beelden beschikbaar zijn.

## Hoogteprofiel

Een route uit een bestand gebruik je via **Kaarttools → Lokale kaartbestanden → Gebruik voor hoogteprofiel**. Kies bij een spoor met meerdere losse delen het gewenste traject. **Hoogtes opvragen** haalt maximaal 21 maaiveldwaarden bij AHN op en gebruikt uitsluitend de geografische positie van de steekproefpunten. Een gekozen route blijft als tijdelijke lijn beschikbaar in het profiel.

Open **Kaarttools → Hoogteprofiel → Lijn tekenen**. Tik op minstens twee kaartpunten en kies **Lijn afronden**. Kies **Hoogtes opvragen** om de grafiek in meter NAP te zien. Onder **Punten bekijken** kun je naar afzonderlijke steekproefpunten gaan. Met **Hoogteprofiel downloaden (CSV)** bewaar je ook de status per punt en de bron. Gebruik de hoogtegegevens voor terreinverkenning. Tussen de opgevraagde punten kunnen plaatselijke verschillen optreden. De app berekent hiermee geen waterdiepte of afstromingsroute.

## Bevolkingsanalyse

Open **Kaarttools → Bevolkingsanalyse** of kies **Bevolkingsanalyse bij incident** in het dossier. Kies afstanden, teken een vlak of selecteer een bestaande contour. De berekening biedt CBS-oppervlakteweging, BAG-weging met terugval en een ruime schatting op basis van geraakte vierkanten. Gegevensdekking staat direct naast de CBS-schatting. Kies bij een incident **Vastleggen bij incident** om een analyse later offline te openen.

Zet onder **Kaartlagen → Bevolking en kwetsbaarheid** de gewenste CBS-laag aan en zoom in. Tik op een CBS-vierkant voor de gepubliceerde aantallen, leeftijd, geslacht, resolutie en peildatum. Na een berekening zijn ook een kaart van de rasterdekking en een indicatieve heatmap beschikbaar. Zie de [rekenmethode](POPULATION-ANALYSIS-METHODOLOGY.md).
