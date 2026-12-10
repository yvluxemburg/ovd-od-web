# Privacy en beveiliging

De openbare standaardbuild is een demonstratie. Voer uitsluitend testgegevens in en gebruik geen persoonsgegevens, politiegegevens of vertrouwelijke operationele informatie. De applicatie kent geen centraal account, backend, tracking of standaardanalytics. Er zijn geen API-sleutels nodig voor de ingebouwde demonstratiebronnen.

## Gegevensstromen

- Incidenten, klachten, checklists, logboeken en configuratie blijven in afzonderlijke IndexedDB-namespaces per omgeving. Exports en back-ups worden lokaal opgebouwd. Twee GitHub Pages-paden van hetzelfde account delen een browserorigin. Die scheiding is bedoeld om vergissingen te voorkomen en biedt geen vertrouwelijkheidsgrens. [Beveiligingsarchitectuur](docs/SECURITY.md)
- PDOK Locatieserver ontvangt de openbare zoektekst ook tijdens het typen om adressuggesties te geven. Open-Meteo ontvangt afgeronde coördinaten na een weersopvraag of bij selectie van een milieuthema met een gekozen locatie. Kaartdiensten ontvangen tegelaanvragen of kaartuitsneden. De omgevingsanalyse ontvangt een zoekrechthoek. Er worden geen incidentnummers, omschrijvingen, logboekregels of contactgegevens meegestuurd.
- Bij een externe navigatielink ontvangt de kaartprovider de gekozen coördinaten. Externe bronlinks vallen onder de voorwaarden van de bronhouder. De host, browser en netwerkdienst kunnen verzoekmetadata verwerken.

## Grenzen van lokale opslag

De browserprofielhouder, andere scripts van dezelfde origin en processen met toegang tot het profiel kunnen bij de lokale gegevens komen. De opslag is wijzigbaar, kan gewist worden en is afhankelijk van quotum en apparaatklok. Het logboek bewaart correcties als afzonderlijke lokale regels voor demonstratie. Het is geen onveranderbaar auditlog of juridisch gevalideerd dossier. Open dezelfde organisatiegegevens bij voorkeur niet in meerdere schrijvende tabs.

**Beheer → Lokale gegevens wissen** verwijdert de lokale configuratie en testregistraties na bevestiging. Verwijder exports afzonderlijk. De serviceworker kan via de browserinstellingen worden verwijderd.

Imports zijn begrensd en gevalideerd. Bronantwoorden en gebruikerswaarden worden als tekst weergegeven. KML-stijlen worden niet als externe configuratie overgenomen. Logo's worden beperkt tot kleine PNG-, JPEG- en WebP-bestanden. CSV maakt formuleachtige tekst inert voor gangbare spreadsheets. Diensten kunnen via eigen HTTPS-kaartlagen worden geconfigureerd. Beoordeel herkomst, gebruiksrechten en gegevensstromen voordat u een configuratie importeert.

Meld een kwetsbaarheid via een besloten kanaal van de organisatie die de deployment beheert. Voeg geen echte incidentgegevens toe aan openbare issues.
