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

De windsector is een vlakke, indicatieve zoekselectie met een vaste straal, openingshoek en modelwindrichting. Er wordt geen concentratie, aankomsttijd, verspreidingssnelheid of veiligheidsafstand berekend. Een snijresultaat zegt alleen dat de geometrie de zoeksector raakt. De getoonde afstand en marker gebruiken het objectpunt dat het dichtst bij de incidentlocatie ligt. Open-Meteo levert modelgegevens. De registratie van brand-, explosie- en gifwolkaandachtsgebieden komt afzonderlijk uit REV en heeft een andere betekenis.

Bestuurlijke grensinformatie geeft geen formele uitspraak over bevoegd gezag of de beheerder van een specifiek water. Voor een vervolganalyse zijn ook de activiteit, het toepasselijke wettelijke regime en waar relevant bron- en beheerdergegevens van dat water nodig.

## Broncontrole

De windkaart vraagt actuele modelwaarden en de volgende zes verwachte uren op bij Open-Meteo. Afhankelijk van de kaartweergave bemonstert de app maximaal zestien locaties. Tussen die punten worden de windsnelheid en de windvector geïnterpoleerd. De kaart toont het resultaat als kleurveld en bewegende stroomlijnen. Pauzeren toont vaste richtingpijltjes. De app ververst bij verplaatsen en periodiek terwijl de laag aanstaat. De visualisatie toont modelwind op 10 meter voor meteorologische oriëntatie. [Open-Meteo documentatie](https://open-meteo.com/en/docs)

De omgevingsanalyse toont kwetsbare locaties, geregistreerde risicoactiviteiten, Natura 2000, oppervlaktewater en als woonfunctie herkenbare BAG-panden met de dichtstbijzijnde vondst en de status van de bronselectie. Overige panden en wegdelen staan onder kaartdetails. De kaart toont per categorie de vier dichtstbijzijnde aandachtspunten. De detail- en exportfuncties behouden de volledige ontvangen selectie. Een lege categorie of onvolledig bronantwoord geeft geen uitsluitsel over de veiligheid.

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
| P2 Livefeeds | Trein, P2000, AIS en ADS-B. Per bron de toegang, volledigheid, vertraging en het recht op hergebruik onderzoeken. |
| P2/P3 GIS | Historische luchtfoto's, MGRS, GPX, offline kaartmateriaal met passende licentie, hoogteprofielen en specialistische 3D-data. |

Interne VTH-systemen, klachtendossiers en LCMS zijn buiten scope voor de openbare PWA.

