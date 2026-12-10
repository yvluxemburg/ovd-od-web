# Lokale gegevens en migratie

De bestaande DEV-site blijft de IndexedDB-database `ovd-od-demo-/ovd-od-web` gebruiken. Versie 1, store `state` en sleutel `local` blijven gelijk. De bestaande catalogusupdate blijft van toepassing. Er wordt geen record naar productie verplaatst. De productieomgeving gebruikt `ovd3-production-local` en dezelfde datastructuur.

Overbrengen verloopt via Beheer → Lokale back-up. De import valideert het bestand, voegt onbekende incidenten en klachten toe en blokkeert conflicten. Bestaande instellingen en markering blijven standaard behouden. De gebruiker kan expliciet de geïmporteerde configuratie toepassen. De back-up omvat geen pushabonnement, kaartcache of tijdelijke analyse.

De geautomatiseerde isolatieproef gebruikt synthetische gegevens volgens het 2.0-schema. Fysieke 2.0-installaties, zeer grote dossiers, onderbroken upgrades en meerdere gelijktijdige schrijvende tabs vragen aanvullende acceptatie.
