# Performance en schermbeelden

2.0 gemeten bij een koude Edge-browsercontext met uitgaande HTTPS-verzoeken geblokkeerd. Tijd loopt vanaf navigatie tot het eerste kaartcanvas aanwezig is. Heap is de gebruikte JavaScript-heap via CDP. De getoonde aanvragen omvatten alle browserverzoeken tot de steekproef. Het zijn enkele rookmetingen met gelijktijdige lokale activiteit, geen statistische benchmark of veldprestatie.

| Scherm | Resolutie | Tijd ms | Verzoeken | Heap MB |
| --- | --- | ---: | ---: | ---: |
| [Telefoon portret](baseline-images/telefoon-portret.png) | 390 × 844 | 2805 | 17 | 5,97 |
| [Telefoon landschap](baseline-images/telefoon-landschap.png) | 844 × 390 | 4468 | 17 | 5,25 |
| [Tablet](baseline-images/tablet.png) | 768 × 1024 | 1607 | 9 | 5,19 |
| [Desktop](baseline-images/desktop.png) | 1366 × 768 | 619 | 9 | 5,93 |

[Ruwe resultaten](baseline-images/metingen.json). Vite rapporteert voor de nieuwe DEV-build 1.019,25 kB JavaScript, 318,56 kB gzip. Dat is afgerond 0,6% groter dan de 2.0-build. Dit vergelijkt bundels. Trek pas conclusies over responstijd na herhaalde metingen onder dezelfde omstandigheden. Nog nodig zijn timings van primaire GIS-processen en een langdurige geheugen-/kaartlaagproef.

De lokale vergelijking van DEV.3 en DEV.4 met dezelfde Vite-versie gaf ongeveer 323,3 en 325,7 kB gzip voor de initiële JavaScript-bestanden. De afzonderlijk geladen incidentwerkruimte groeide van 4,1 naar 6,1 kB gzip. Dit zijn bestandsgroottes onder dezelfde lokale buildinstellingen.

DEV.5 kwam onder dezelfde instellingen uit op ongeveer 327,2 kB gzip voor de initiële JavaScript-bestanden en 6,1 kB gzip voor de afzonderlijk geladen werkruimte. De archiefzoekopdracht werkt op de lokale incidentenlijst.

DEV.6 komt onder dezelfde lokale buildinstellingen uit op ongeveer 327,9 kB gzip voor de initiële JavaScript-bestanden. Het sjabloon hergebruikt de lokale profielconfiguratie en vraagt geen extra databron op.

De lokale DEV.7- en DEV.8-builds bevatten respectievelijk 329.183 en 330.945 bytes gzip aan initiële JavaScript-bestanden, gemeten met dezelfde gzip-instellingen. Het bronnenoverzicht voegt geen afzonderlijke bronopvragen toe. Laadtijd en geheugengebruik van DEV.8 zijn niet opnieuw gemeten.
