# Operationele uitbreiding

De publieke PWA gebruikt openbare bronnen. Kaartprofielen en demonstratiegegevens blijven lokaal in de browser. De configuratie bevat een centraal kaartlagenregister in `src/config.ts`. WMS-opvragen gebruiken de laagnamen uit de capabilities van de betreffende bron.

## In deze versie

| P | Functie | Bereik |
| --- | --- | --- |
| 1 | Herkomstsector | Zoekt openbare geregistreerde REV-activiteiten die de bovenwindse sector raken. Het register bevat geen volledige lijst van mogelijke emissiebronnen. |
| 1 | Verspreidingssector | Bevraagt BAG-panden, BGT-weg- en waterdelen, Natura 2000 en openbare REV-objecten. Selecteert objectgeometrieën die de benedenwindse sector raken. |
| 1 | Bestuurlijke locatieanalyse | Brengt gemeente, provincie en waterschapsgebied in beeld met drie landelijke WMS-objectopvragen. Linkt door naar Omgevingsloket en officiële bekendmakingen. |
| 1 | Kaartprofielen | Twaalf operationele keuzes en eigen profielen die lokaal worden opgeslagen en meekomen in de configuratie-export. Toepassen vervangt de actieve informatielagen. |
| 1 | Landelijke bronlagen | Waterschapsgrenzen, waterlopen en waterlichamen, waterbouwkundige objecten, geregistreerde BRO-bodemlocaties en drie geregistreerde REV-aandachtslagen. |
| 2 | Terrein | Landelijk maaiveld uit AHN/DTM als kaartlaag. |
| 1 | Luchtmeetnet | Landelijke stationslijst met zoekfunctie. De gekozen locatie is op de kaart te tonen. Vraag per ondersteunde stof de laatste stationmeting op. |
| 1 | Watermetingen | Zoek rond een kaartlocatie naar waterhoogte of afvoer uit Rijkswaterstaat WaterWebservices. Toon een meetpunt op de kaart en exporteer de getoonde reeksen als CSV. |
| 1 | Waterincidentanalyse | Zoek rond een kaart- of incidentlocatie naar oppervlaktewater, gemalen, stuwen, sluizen, duikers en Rijkswaterstaat-meetreeksen. Bekijk het territoriale waterschap en de geregistreerde waterbeheerder per object. |

De windsector is een vlakke, indicatieve zoekselectie met een vaste straal, openingshoek en modelwindrichting. Er wordt geen concentratie, aankomsttijd, verspreidingssnelheid of veiligheidsafstand berekend. Een snijresultaat zegt alleen dat de geometrie de zoeksector raakt. De getoonde afstand en marker gebruiken het objectpunt dat het dichtst bij de incidentlocatie ligt. Open-Meteo levert modelgegevens. De registratie van brand-, explosie- en gifwolkaandachtsgebieden komt afzonderlijk uit REV en heeft een andere betekenis.

Bestuurlijke grensinformatie geeft geen formele uitspraak over bevoegd gezag of de beheerder van een specifiek water. Voor een vervolganalyse zijn ook de activiteit, het toepasselijke wettelijke regime en waar relevant bron- en beheerdergegevens van dat water nodig.

## Broncontrole

Bij een incident opent het onderdeel **Overzicht** naast de kaart. **Incidentbeeld actualiseren** haalt de modelwind, omgevingsanalyse en bestuurlijke organisaties op voor de vastgelegde incidentlocatie. Voor de standaardtypen brand, asbest, gevaarlijke stoffen, emissie en geur gebruikt de omgevingsanalyse bij recente modelwind vanaf 1 km/u een benedenwindse zoeksector van 60°. In andere gevallen gebruikt de analyse een cirkel. Het overzicht toont het dichtstbijzijnde punt per categorie, het moment van bevragen, beschikbare bronstanden en open checklistpunten.

Gebruik de zwevende knop **Incidentlocatie** en tik op de kaart om de rode markering vast te zetten. Voor een gevonden adres, ingevoerde coördinaten of een GPS-positie kies je **Gebruik geselecteerde locatie** nadat je de kaartknop hebt ingeschakeld. Gewone kaarttikken selecteren een onderzoekspunt voor de kaarttools. De incidentmarkering wordt lokaal bewaard. Als een incident geopend is, slaat een bewuste verplaatsing de nieuwe coördinaten bij dat incident op. Open je een ander opgeslagen incident, dan toont de kaart de vastgelegde locatie van dat incident.

De analyse raadpleegt aanvullend OpenStreetMap voor scholen, herkenbare geregistreerde kaartpunten voor kinderopvang, ziekenhuizen, klinieken, verpleeghuizen en begeleid wonen. De opvraag is begrensd tot 5 km en maximaal 400 objecten. De browser stuurt een op honderdsten van graden afgerond zoekkader naar de [Europese Overpass-dienst](https://ovp.dresel.systems/). Gebouwen en terreinen worden als benaderd kaartpunt behandeld. OSM is een aanvullende bron waarvan dekking en actualiteit variëren. De bronstand is het tijdstip van de OSM-database en de actualiteit per object kan onbekend zijn. Raadpleeg voor formele registerinformatie ook [DUO](https://www.duo.nl/open_onderwijsdata/) en het [Landelijk Register Kinderopvang](https://www.landelijkregisterkinderopvang.nl/). [OpenStreetMap-licentie en bronvermelding](https://www.openstreetmap.org/copyright)

De bestuurlijke locatieanalyse toont daarnaast omgevingsdienst en veiligheidsregio. De RIVM-laag `rivm_omgevingsdiensten_actueel` en CBS-laag `veiligheidsregio_gegeneraliseerd` zijn met GetFeatureInfo gecontroleerd. De contactlinks verwijzen naar de organisatie of de landelijke gids. [Atlas Leefomgeving](https://www.atlasleefomgeving.nl/omgevingsdiensten-1) · [Rijksoverheid](https://www.rijksoverheid.nl/themas/recht-veiligheid-en-defensie/veiligheidsregios-en-crisisbeheersing/veiligheidsregios)

De windkaart vraagt actuele modelwaarden en de volgende zes verwachte uren op bij Open-Meteo. Afhankelijk van de kaartweergave bemonstert de app maximaal zestien locaties. Tussen die punten worden de windsnelheid en de windvector geïnterpoleerd. De kaart toont het resultaat als kleurveld en bewegende stroomlijnen. Pauzeren toont vaste richtingpijltjes. De app ververst bij verplaatsen en periodiek terwijl de laag aanstaat. De visualisatie toont modelwind op 10 meter voor meteorologische oriëntatie. [Open-Meteo documentatie](https://open-meteo.com/en/docs)

Zet eerst een incidentlocatie vast met de zwevende kaartknop of open een opgeslagen incident. De omgevingsanalyse gebruikt die locatie als middelpunt van de cirkel of als vertrekpunt van de windsector. Kaarttikken en zoekopdrachten laten de resultaten op het incidentpunt staan. Na het verplaatsen van de incidentmarkering kun je een nieuwe analyse uitvoeren.

De omgevingsanalyse toont in gewone taal wat er rond het incident is gevonden. De kleur van een categorie komt overeen met de kleur van de kaartpunten. Standaard staan per aandachtcategorie maximaal twaalf nabije punten op de kaart. Toon extra punten per categorie of open **Gebouwen, wegen en overige kaartdetails** voor aanvullend kaartmateriaal. Gebruik **Toon onderzoeksgebied op kaart** om naar het resultaatgebied te gaan.

Tik op een kaartpunt of open een locatie uit de lijst voor het type, de afstand vanaf het incident, de coördinaten en de bron. Bij overlappende punten kun je in de kaart kiezen tussen de locaties. Objecten uit het REV tonen de kwetsbaarheidsklasse, gebruiksfunctie of activiteit voor zover de bron die levert. Een kaartpunt voor een vlak of lijn markeert het dichtstbijzijnde punt van het object. De detail- en exportfuncties behouden de ontvangen selectie. Een lege categorie of onvolledig bronantwoord geeft geen uitsluitsel over de veiligheid.

Alle onderstaande WMS-lagen gaven een PNG-respons met HTTP 200 en browser-CORS bij een GetMap in EPSG:3857. Voor de bestuurlijke analyse zijn de naamvelden van gemeente, provincie en waterschap gecontroleerd via GetFeatureInfo. Endpointbereikbaarheid is geen garantie over lokale dekking.

| Bron | Laag of selectie | Gebruiksinformatie |
| --- | --- | --- |
| [Waterschapsgrenzen](https://www.pdok.nl/ogc-webservices/-/article/waterschappen-waterschapsgrenzen-imso) | `waterschap` via `/hwh/waterschappen-waterschapsgrenzen-imso/wms/v2_0` | Raadpleeg datasetmetadata bij verder hergebruik. |
| [Waterschappen Hydrografie](https://api.pdok.nl/hwh/waterschappen-hydrografie/ogc/v1) | `HY.PhysicalWaters.Waterbodies` en `HY.PhysicalWaters.ManMadeObject` via `/hwh/waterschappen-hydrografie/wms/v2_0` | Brondata CC BY-NC-ND 4.0. Rechtstreekse raadpleging in de demonstratie. Voor kaartbeeldexport moeten deze lagen uit staan. |
| [BRO-bodemverontreiniging](https://www.pdok.nl/-/nieuwe-bro-dataset-overheidsbesluit-bodemverontreiniging-sld-bij-pdok-beschikbaar) | `sld_soil_location` via `/tno/bro-overheidsbesluit-bodemverontreiniging/wms/v1_0` | Raadpleeg datasetmetadata voor hergebruik. Historische aanlevering loopt. |
| [AHN/DTM](https://data.overheid.nl/dataset/47b9ba38-d47c-44da-b4f0-f2b850039239) | `EL.GridCoverage` via `/rws/hoogte/dtm/wms/v1_0` | CC0 1.0. |
| [REV-kaartservices](https://www.registerexterneveiligheid.nl/kaartbeelden) | `rev-portaal.nl/geoserver/wms`, per type geregistreerd aandachtsgebied de sublagen `ev`, `bl` en `bn` | Publieke kaartdienst. Raadpleeg de bronvoorwaarden voor verder hergebruik. |

PDOK-paden in de tabel beginnen met `https://service.pdok.nl`.

### Luchtmeetnet

De openbare API `https://api.luchtmeetnet.nl/open_api` geeft HTTP 200 en browser-CORS voor de stationslijst, details en stationmetingen. De app vraagt de lijst op na een gebruikersactie, haalt alleen gegevens op voor het geselecteerde station en filtert per stof. Er is geen achtergrondpolling. De app toont de meetperiode, het ophaaltijdstip, het stationstype en de beheerder. Vanaf drie uur na het einde van een meting markeert de app de waarde als verouderd. Metingen kunnen nog worden bijgesteld. Stationsmetingen geven geen uitsluitsel over een plaatselijke gevaarlijke-stoffenwolk. [API en fair-usebeleid](https://api-docs.luchtmeetnet.nl/)

### Watermetingen

De openbare Rijkswaterstaat-WFS `https://geo.rijkswaterstaat.nl/services/ogc/hws/DDAPI20/ows` levert GeoJSON met CORS voor `locatiesmetlaatstewaarneming`. De app filtert per opvraag op oppervlaktewater, waterhoogte (`WATHTE`) of debiet (`Q`) en een zoekrechthoek, begrensd tot 150 bronrecords. De app filtert de cirkel en berekent hemelsbrede afstanden lokaal. Waterhoogte behoudt de oorspronkelijke eenheid en referentiehoogte. Het overzicht toont de bronstatus en kwaliteitscode; onbruikbare waarden worden onderdrukt. Reeksen ouder dan twee uur staan standaard uit. De API kan oudere, ongecontroleerde of ontbrekende waarden teruggeven. Gebruiksrecht voor de WaterWebservices-data is CC0. [Rijkswaterstaat Waterdata](https://rijkswaterstaatdata.nl/waterdata/)

### Waterincidentanalyse

Bij **Ketenpartners op locatie** in Kaarttools en het incidentoverzicht controleert de app automatisch of het geselecteerde punt op een actueel watervlak valt. Hiervoor worden de [BGT-waterdelen van PDOK](https://api.pdok.nl/lv/bgt/ogc/v1/collections/waterdeel) en IMWA-oppervlaktewateren op exacte geometrische overlap gecontroleerd. De ligging in het [waterkwaliteitsbeheergebied van het Rijk](https://data.overheid.nl/dataset/46137-waterkwaliteitsbeheer-rijk-2024-actualisatie-omgevingsregeling) wordt vervolgens gemeten via een WFS 2.0-puntintersectie met laagnaam `waterkwaliteitsbeheer_rijk` en `RESULTTYPE=hits`. Buiten het aangetoonde rijksbeheer wordt een eenduidig geregistreerd waterschap vermeld. Een territoriale waterschapsgrens alleen bepaalt dit resultaat niet. De indicatie betreft directe lozingen en blijft afhankelijk van de aard van de activiteit. [IPLO · bevoegd gezag bij lozingen](https://iplo.nl/thema/water/handreiking-lozingen/voordat-lozing-start-verandert/bevoegd-gezag-omgevingswet/bevoegd-gezag-lozingen/)

Selecteer een onderzoekslocatie via kaart, zoekbalk of GPS. Open **Watermetingen → Waterincidentanalyse** of kies **Waterincidentanalyse openen** bij een incident. Kies 250 m tot 5 km voor waterobjecten. De zoekafstand voor Rijkswaterstaat-metingen is 10 km. Kies **Toon op kaart** voor het individuele object of **Gebruik als onderzoekspunt** om de selectie te verplaatsen naar het dichtstbijzijnde punt van een waterobject.

- De [oppervlaktewatercollecties van PDOK](https://api.pdok.nl/hwh/waterschappen-oppervlaktewateren-imwa/ogc/v1/collections) leveren `waterdeel` en `oppervlaktewaterlichaam`. De [kunstwerkcollecties van PDOK](https://api.pdok.nl/hwh/waterschappen-kunstwerken-imwa/ogc/v2/collections) leveren `gemaal`, `stuw`, `sluis` en `duiker`. De app gebruikt `/collections/{id}/items?f=json&bbox=…&limit=100`. Beide datasets komen van de waterschappen via Het Waterschapshuis en vallen onder CC BY-SA 4.0. [Metadata oppervlaktewater](https://data.overheid.nl/en/dataset/54318-waterschappen-oppervlaktewateren-imwa), [metadata kunstwerken](https://data.overheid.nl/dataset/81623-waterschappen-kunstwerken-imwa).
- Bronantwoorden zijn begrensd. Waterschappen kunnen verschillende objecten en kenmerken aanleveren. De opgegeven objectbeheerder komt uit `waterbeheerder`. De naam uit de [waterschapsgrenzen](https://www.pdok.nl/ogc-webservices/-/article/waterschappen-waterschapsgrenzen-imso) geeft het gebied van de gekozen locatie aan. Controleer het beheer van rijkswateren en de actuele situatie bij de bronhouder.
- De afstanden zijn hemelsbreed. Hydrologische verbindingen, stromingsrichting, bediening van kunstwerken en een stroomafwaartse route zijn met deze bevragingen onbekend. Meetpunten kunnen bij een ander water horen. De analyse gebruikt alleen locatie en zoekbegrenzing in bronvragen en bewaart de resultaten in het geheugen van de geopende app.

## Resterende ontwikkelfasen

| Thema | Kandidaten en nog benodigde verificatie |
| --- | --- |
| P1 Meteorologie | KNMI-waarnemingen, radar, historische wind en waarschuwingen. Toegang, actualiteit en de mogelijkheden van een publieke frontend per dienst vaststellen. |
| P1 Lucht, geluid en emissies | Landsdekkende kaart met alle stationpunten, Emissieregistratie/E-PRTR, Atlas Leefomgeving en CVGG. Historische, gemodelleerde en actuele gegevens labelen; representativiteit en bronbereik documenteren. |
| P1 Kwetsbaarheid | DUO, LRK, CBS, BAG-gebruiksfuncties en aanvullende openbare registerselecties. Valideer classificatie en volledigheid vóór tellingen. |
| P1 Water | Aanvullende waterkwaliteitsmetingen, openbare lozingsbronnen en beheergrenzen. Stroomafwaartse modellering vereist een gevalideerd netwerk inclusief kunstwerken en actuele afvoer. |
| P1 Juridisch | DSO en KOOP, officiële geometrieën en documenten. Uitzoeken welke zoekfuncties zonder sleutel in de publieke frontend kunnen draaien. |
| P1 Bereikbaarheid | NWB, actuele NDW-feeds en spoor- en vaarwegbronnen. Technische dekking en een stabiel actueel protocol verifiëren. |
| P1/P2 Natuur en regio | Brandweer, EFFIS en openbare Utrechtse datasets voor bodem, ecologie, industrie en infrastructuur. Per dataset laag-ID, actualiteit, CORS en hergebruik bevestigen. |
| P2 Livefeeds | AIS en ADS-B. Per bron de toegang, volledigheid, vertraging en het recht op hergebruik onderzoeken. |

### Openbare P2000-alarmeringen

Open **P2000** en zet de kaartlaag aan. De app vraagt hoogstens eenmaal per minuut maximaal honderd recente meldingen uit de afgelopen drie uur op zolang de pagina zichtbaar is. De kaart toont driehoekjes bij meldingen waarvoor Zwaailicht.nl coördinaten levert. Coördinaten worden afgerond tot drie decimalen voor Brandweer en KNRM en twee voor de andere diensten. Meldingen die geen kaartpositie hebben blijven in de lijst. De app slaat geen ruwe pagertekst, huisnummers of automatisch gegenereerde incidentsamenvattingen op.

Open een lokaal incident en kies **Koppel aan incident** bij een melding. De app haalt de gekozen melding en het eventuele broncluster op, inclusief de ontvangen meldingen, namen van eenheden, posten of ontvangers, disciplines en bronlinks. Alleen deze expliciete koppeling slaat een lokale momentopname op. Rapportage neemt de opname op in PDF, CSV, JSON en GeoJSON. De kaartuitsnede bevat geen losse P2000-markeringen uit de feed. Via het incidentoverzicht of de rapportagemodule kun je de koppeling bijwerken of verwijderen. Bronverzoeken bevatten uitsluitend bronparameters en sleutels van publieke meldingen.

De bron leidt de koppeling binnen een broncluster automatisch af. De ontvangen namen geven alarmering weer en bieden geen bevestiging van daadwerkelijke inzet. De API levert geen volledige capcodelijst of bezetting uit de meldkamer. [API-beschrijving](https://zwaailicht.nl/api) · [Voorwaarden voor hergebruik](https://zwaailicht.nl/voorwaarden)
| P2/P3 GIS | Historische luchtfoto's, MGRS, GPX, offline kaartmateriaal met passende licentie, hoogteprofielen en specialistische 3D-data. |

Interne VTH-systemen, klachtendossiers en LCMS zijn buiten scope voor de openbare PWA.

