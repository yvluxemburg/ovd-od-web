# Gebruikershandleiding

## Kaart

Vanaf drie tekens toont de adresbalk suggesties van PDOK. Tik op een suggestie of kies met de pijltjes en Enter. De locatieknop naast **Zoeken** vraagt de apparaatlocatie op. Sta locatiegebruik toe als de browser daarom vraagt. De app probeert bij een mislukte eerste bepaling een nauwkeuriger opvraag.

Zoek op adres of postcode via PDOK of voer `52.0907, 5.1214` (WGS84, breedtegraad gevolgd door lengtegraad) of `RD 155000 463000` in. Klik op een resultaat of direct op de kaart. Open **Kaarttools** voor beide coördinaatnotaties, kopiëren, objectinformatie en externe navigatie. De pijl met N zet de kaart terug naar het noorden. De GPS-knop vraagt eenmalig locatie op en de tweede knop volgt de locatie zolang de pagina en browser dat toelaten. De blauwe cirkel toont de gerapporteerde nauwkeurigheid.

Gebruik **Kaarttools** voor markeringen, cirkels, lijnen, polygonen en metingen. Beëindig meerpuntstekeningen met een dubbeltik of dubbelklik op het laatste punt. Tekeningen blijven in de actieve sessie beschikbaar en zijn exporteerbaar als GeoJSON. Een PNG-export is afhankelijk van de kaartbron en CORS.

## Operationele functies

- **Kaartlagen** toont achtergronden en gefilterde informatielagen. Open een laagregel voor dekking, categorie, volgorde en WMS-legenda. Favorieten hebben een ster.
- **Meteorologie** haalt modelgegevens op voor de geselecteerde locatie of het kaartmiddelpunt. De tijdlijn toont komende uren. De kaartpijl wijst met de wind mee. De tekst vermeldt ook waar de wind vandaan komt. Controleer modeltijd en ophaaltijd.
- **Incidenten** registreert meerdere lokale testincidenten. Kies eerst een locatie op de kaart, met de zoekbalk of met GPS. Profielen bevatten gekoppelde lagen en een checklist. In **Logboek** zijn automatische tijdstempels, zoek- en sorteerfuncties, een herkenbare correctieregel en CSV-export beschikbaar.
- **Milieuklachten** bevat configureerbare thema's, gekoppelde kaartlagen, checklists en lokale registratie van locatie en waarnemingen. Vanuit het gekozen thema zijn de omgevingsanalyse en weersopvraag bereikbaar.
- **Omgevingsanalyse** doorzoekt geconfigureerde vectorbronnen binnen een gekozen afstand, tekent de onderzoeksring en toont geografische resultaten en brondekking. Exporteer CSV of GeoJSON. Bronlimieten en uitval kunnen tot deelresultaten leiden.
- **Aandachtsgebieden** toont cirkels, sectoren en gebieden in de richting waarin de wind zich verplaatst. Teken vrije gebieden via de knop voor een polygoon. Gebruik de uitkomst uitsluitend voor eerste beeldvorming. Er is geen gevalideerde verspreidingsberekening, veiligheidsafstand of formele effectgebiedbepaling.
- **Rapportage** biedt JSON, GeoJSON, CSV-logboek en een afdrukrapport. Open het rapport en kies in de browser **Opslaan als PDF**. Het rapport bevat contactloze organisatie- en incidentgegevens, tijdlijn, acties, besluiten, bronvermelding en optioneel de beschikbare kaartuitsnede, bijpassende meteorologie en omgevingsanalyse.
- **Informatiebronnen** verwijst naar publieke informatievoorziening voor verkeer, scheepvaart, water, spoor, luchtkwaliteit, waarschuwingen en crisisinformatie.

## Installatie en offline gebruik

Gebruik de installatieoptie van de browser of voeg de site op iOS via het deelmenu toe aan het beginscherm. Laat de applicatie eerst volledig online laden. **Beheer** toont of de serviceworker gereed is. Offline zijn de applicatie, lokale testregistraties, checklists, instellingen, tekenen en coördinateninvoer beschikbaar. Externe gegevens zijn afhankelijk van netwerktoegang. Exporteer gegevens die u wilt bewaren voordat u browsergegevens wist.
