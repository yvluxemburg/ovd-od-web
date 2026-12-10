# Technische besluiten

| Besluit | Reden en gevolg |
| --- | --- |
| OpenLayers, React en de huidige modules behouden | De kernworkflows en brede protocolondersteuning bestaan. Verplaatsingen zonder functioneel voordeel verhogen regressierisico. |
| DEV opent de bestaande IndexedDB-naam op het oorspronkelijke projectpad | Bestaande incidenten en branding blijven ter plaatse. Productie begint in een afzonderlijke database met dezelfde schemaversie. |
| Scheiding via scopes en eigen cachenamen | Beide Pages-projecten delen een origin. De nieuwe workers ruimen alleen caches van hun eigen omgeving op. Oude 2.0-caches worden ongemoeid gelaten. |
| Artefactattestatie vanuit de bronrepo en lokale GitHub-tokens | Onafhankelijke publicatie zonder te beheren cross-repositorytoken. Productie accepteert alleen de bedoelde workflow op main. |
| Expliciete back-up, toevoegen bij import | Een import overschrijft bestaande incidenten en klachten niet. Afwijkende dubbele ID’s stoppen de hele import. Configuratie wordt alleen op verzoek vervangen. |
