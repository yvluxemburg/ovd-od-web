# Beveiligingsarchitectuur

[Privacybeleid en bestaande gegevensstromen](../SECURITY.md) blijven gelden. Beide openbare Pages-sites zijn uitsluitend geschikt voor openbare broninformatie en testregistraties. Twee paden op `yvluxemburg.github.io` delen browserrechten. De opslag- en serviceworker-namespaces voorkomen normale onderlinge beïnvloeding. Voor gevoelige dossiers zijn onder andere een afzonderlijke vertrouwde origin, passend identity- en dossierbeheer en organisatorische goedkeuring vereist.

Back-ups bevatten leesbare lokale data. Gebruik een door de organisatie toegestane opslaglocatie. Import vraagt keuze en bevestiging en valideert bestandsgrootte, gegevensstructuur, bronlinks en verwijzingen. De app verstuurt het back-upbestand nergens heen.

Lokale testfoto’s worden op bestandsinhoud, dimensies en grootte gecontroleerd. De browser tekent het geopende beeld opnieuw, verkleint het en slaat alleen een JPEG-kopie zonder oorspronkelijke metadata op. Een beeld kan zelf herkenbare of vertrouwelijke informatie bevatten. Gebruik alleen synthetische testbeelden. Standaardrapporten bevatten alleen fotometadata. Expliciete foto-export en lokale back-ups kunnen de foto’s bevatten en blijven leesbaar buiten de app.

Testdocumenten worden op grootte, extensie en bestandsinhoud gecontroleerd bij toevoegen en importeren. De app biedt documenten alleen als download aan en voert ze nergens uit. De documentbytes blijven behouden, inclusief eventueel aanwezige metadata of inhoud die een extern programma kan uitvoeren. Gebruik uitsluitend vertrouwde synthetische proefbestanden. Dossierback-ups bevatten de volledige documenten. Reguliere rapporten bevatten alleen hun bestandsgegevens.

De releaseketen gebruikt per job minimale ingebouwde GitHub-rechten, attestatie, een controle vóór uitrol en eigenaarreview. Er is geen permanent uitrolgeheim tussen repositories. Zie [Releaseproces](RELEASE-PROCESS.md).
