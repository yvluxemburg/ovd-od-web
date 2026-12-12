# Bevolkingsanalyse — architectuur

- `catalog.ts` beheert de gevalideerde CBS-configuratie, aantalsvelden, stijlen, peildatum en broncodes. De gewone kaartlagen gebruiken de bestaande OpenLayers WMS-adapter. De bevolkingsberekening leest WFS-vectorgegevens.
- `sources.ts` verzorgt begrensde en geannuleerde bronrequests. CBS-paginering controleert een vooraf opgegeven aantal. BAG-cursors blijven beperkt tot dezelfde PDOK-collectie. Bronobservaties sluiten aan op Informatiebronnen.
- `calculate.ts` rekent in RD New. `profile.worker.ts` berekent per gebied de intersecties en per veld de dekking. `scenarios.ts` gebruikt polygon-clipping voor de ruimtelijke vergelijking van twee onafhankelijke gebieden.
- `PopulationPanel.tsx` groepeert indicatoren, leeftijdsverdeling, scenario’s en export. De kaart rendert desgewenst informatie over rasterdekking of een indicatieve heatmap uit de analyse. De bestaande WMS-kaart blijft onafhankelijk van de analyse.
- `report.ts` valideert en maakt lokale momentopnamen. Een opgeslagen momentopname bevat de afgeleide resultaten en begrenzingen. Adressen en afzonderlijke BAG-woonpunten komen daar niet in terecht. Back-up en bestaande rapportage gebruiken dezelfde afgeleide gegevens.

Een sessiecache bewaart maximaal drie opvragen. De app kan dezelfde rasteruitsnede en bronselectie na netwerkuitval opnieuw gebruiken zolang de sessie open is. Het dashboard toont dan de oorspronkelijke opvraagtijd. Na herladen blijven opgeslagen incidentmomentopnamen beschikbaar via IndexedDB. Bronverzoeken bevatten uitsluitend geografische selecties. De vrijgavearchitectuur van DEV en PROD blijft van toepassing.
