# Migratie Android naar web

De aangeleverde projectmap was leeg en de naastgelegen projectmappen bevatten geen herkenbare OvD-OD Android-broncode, APK, Gradle-project of Android-manifest. Er is geen Android-app aangepast. Er kon geen één-op-één vergelijk worden gemaakt van schermen, Android-functionaliteiten, broncontracten, instellingen, testgegevens of kaartstijlen. Het project is gebouwd op de aangeleverde functionele specificaties.

| Opdrachtgebied | Webimplementatie |
| --- | --- |
| Kaart en locatie | OpenLayers, PDOK, RD/WGS84, GPS, inspectie, tekenen en meten |
| Lokale uitvoering | IndexedDB, publieke statische hosting, installatie en offline applicatieschil |
| Operationele registratie | Meerdere testincidenten, milieuklachten, checklists en correctieregels |
| Omgevingsbeeld | Begrensde vectoranalyse, lokale windvector en indicatieve gebieden |
| Beheer | Organisatie-instellingen, configureerbare profielen, laaghuis en JSON-uitwisseling |
| Export | CSV, JSON, GeoJSON, PNG indien mogelijk en browserafdruk/PDF |

De nieuwe webmogelijkheden omvatten distributie zonder app-store, configuratie-uitwisseling en één responsive interface voor meerdere platformen. Relatieve verbeteringen ten opzichte van Android kunnen pas worden bevestigd door de oorspronkelijke app te testen.

## Vervolg

1. Lever de Android-bron en testdata aan voor een functiematrix en regressievergelijking.
2. Rond veldacceptatie op echte Android- en iOS-apparaten af en test uitrol en vervanging op de uiteindelijke GitHub Pages-URL.
3. Leg per omgevingsdienst bronverantwoordelijkheid en actualiteitsvereisten vast. Breid uit met gevalideerde objectcategorieën, provinciale bronnen en volledigheidsindicatoren.
4. Gebruik bij een operationele uitrol een beveiligde backend voor autorisatie, synchronisatie, bewaartermijnen en controleerbare logging.
