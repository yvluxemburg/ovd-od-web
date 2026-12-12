# Bekende beperkingen

- De 3.0-ontwikkeling is nog in uitvoering. [Voortgang per onderdeel](OVD-3.0-IMPLEMENTATION-REPORT.md).
- De openbare omgevingen delen een browserorigin en zijn demonstraties. Browseropslag is profielgebonden en wijzigbaar.
- Nieuwe installatie, updates en verwijderen op fysieke iOS-, Android- en desktopapparaten zijn nog niet volledig geaccepteerd.
- De juridische, hydrologische, meteorologische en andere bronbeperkingen blijven van toepassing. [Bronnen](bronnen.md).
- Kaartgebieden, tijdelijke onderzoeksgegevens, browsercache en pushabonnement worden niet in een lokale back-up opgenomen.
- Handmatig vastgelegde bronmomentopnamen gaan wel mee in de back-up. Ze bevatten maximaal twaalf punten per analysecategorie, zonder oorspronkelijke objectvlakken, bronbestanden of tegels. Er kunnen maximaal twintig opnamen per incident worden vastgelegd.
- Per incident kunnen honderd testmonsters worden bijgehouden. Foto’s, formele ketenregistratie en laboratoriumkoppelingen zijn niet beschikbaar. Een overdrachtsconcept is lokaal en handmatig deelbaar. De app registreert geen ontvangst of bevestiging door een andere partij.
- Een getekend zoekgebied bestaat uit één vlak met maximaal tachtig hoekpunten binnen 20 km van het incident. Sommige bronnen leveren alleen deelresultaten. De OSM-voorzieningen worden bevraagd tot 5 km van de incidentlocatie.
- Het bronnenoverzicht volgt opvragen in één geopende appinstantie. Een tegelstatus betreft de laatste tegelrespons. De status van objectinformatie betreft alleen opgevraagde WMS- en ODU-dakdetails. Al geladen vectorobjecten leveren bij een lokale kaartklik geen nieuwe bronopvraag op. Raadpleeg de betreffende module voor treffer, plaats, dekking of beheerder.
- Vrije kaarttekeningen, metingen en hun tekenhistorie bestaan gedurende de geopende sessie. GeoJSON kan de geometrieën bewaren. Zoekgebieden uit de analyse en berekende aandachtsgebieden worden via hun eigen module gewijzigd.
- Lokale kaartbestanden zijn gebonden aan de geopende sessie. GeoJSON gebruikt WGS84. Per bestand gelden 2 MiB, 2.000 objecten en 40.000 coördinaten. KML-stijlen, externe verwijzingen, complexe eigenschappen en GPX-tijdsporen gaan niet mee in de GeoJSON-uitvoer. Een als zoekgebied gekozen grens wordt afzonderlijk gekopieerd. De kaartlaag zelf valt buiten incidentexports en back-ups.
- Het kaartprofiel gebruikt één herstelpunt per lokale browseropslag. Een configuratie-import of back-upimport die de configuratie vervangt, sluit dit herstelpunt af. Het punt reist niet mee in exports. Bij herstel blijven nieuwe lagen beschikbaar en krijgen de eerder actieve lagen voorrang als het schermmaximum wordt bereikt.
- Geïmporteerde zoekgebieden gebruiken één onderdeel zonder gaten. Dezelfde vorm- en afstandslimieten als voor getekende zoekgebieden gelden. Samengestelde vlakken en vlakken met gaten zijn beschikbaar als kaartlaag.
