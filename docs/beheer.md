# Beheer

Open **Beheer** om applicatienaam, organisatie, logo, kleuren, thema, eenheden, kaartmiddelpunt, zoom, standaardachtergrond, onderzoeksafstanden, rapporttitel en kaartuitsnede in te stellen. Gebruik **Instellingen opslaan** om wijzigingen toe te passen. Bewerk kaartlagen in **Kaartlagen** en profielen, checklists en koppelingen in **Beheer**. Een configuratie-export neemt alle actieve lagen, volgorde, favorieten, categorieën en koppelingen mee.

De versie-1-JSON-import controleert onder meer afmetingen van de invoer, velden, toegestane protocollen, unieke ID's, verwijzingen, coördinaten, kleuren en rasterlogo's. Importeer uitsluitend configuraties van vertrouwde beheerders. Download een export om het schema te bekijken. Een eigen bron vereist HTTPS, browser-CORS en gebruiksrechten. WMTS gebruikt EPSG:3857 via GetCapabilities. Geef voor WMS en WFS de exacte laagnaam op. XYZ gebruikt een tegelpatroon. Vector tiles ondersteunen Web Mercator MVT met een generieke opmaak. WFS verwacht 2.0.0 met GeoJSON-uitvoer. OGC API Features verwacht een `items`-URL. Voeg voor GeoJSON, WFS en OGC API Features een analysetype toe om de bron mee te nemen in de omgevingsanalyse.

De kaart laadt een achtergrond en maximaal acht informatielagen. Voor een overzichtelijke respons gebruikt de app begrensde bboxes, verzoeklimieten, tijdslimieten en waar mogelijk annulering. Grote feature-antwoorden en overmatige aantallen worden geweigerd. Rastertegels gebruiken een begrensde OpenLayers-cache in het werkgeheugen. De serviceworker precachet uitsluitend gebouwde appbestanden binnen zijn eigen scope.

## Architectuur

| Module | Verantwoordelijkheid |
| --- | --- |
| `src/App.tsx` | Werkruimte, gedeelde selectie en module-integratie |
| `src/config.ts` | Typen, initiële broncatalogus en validatie van configuratie |
| `src/features/map/` | OpenLayers-viewport, laagadapters, tekenen, meten en inspectie |
| `src/services/` | Databronnen, begrensde fetch en foutafhandeling |
| `src/features/` | Incidentschermen, klachten, analyse, meteorologie, export en beheer |
| `src/storage.ts` | Lokaal opslagcontract en IndexedDB-transacties |
| `vite.config.ts` | Relatieve buildpaden en versiegebonden offline applicatieschil |

De opslaginterface is bewust apart gehouden. Een beveiligde vervolgversie vereist eigen authenticatie, autorisatie, synchrone serverregistratie en auditvoorziening. Browseropslag biedt geen teamcoördinatie. Gebruik bij gelijktijdige lokale wijzigingen één tabblad.
