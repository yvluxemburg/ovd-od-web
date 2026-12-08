# OV-datadienst

De kaart op GitHub Pages leest twee JSON-eindpunten van deze dienst. De dienst ontvangt alleen verzoeken voor `/bus` en `/train`. De kaart stuurt geen kaartcoördinaten of incidentgegevens mee.

1. Installeer Python 3.10 of hoger en voer `python -m pip install -r services/transit/requirements.txt` uit.
2. De feeds zijn openbaar. De OV-datadienst gebruikt uitgaand TCP-verkeer op poort 7658 voor bussen en 7664 voor treinen.
3. Start `python services/transit/relay.py`. De dienst luistert standaard op `127.0.0.1:8787`. Publiceer de dienst voor andere apparaten via HTTPS met een reverse proxy en begrens de verkeerstoegang volgens de gebruiksvoorwaarden van de bronhouders.
4. Open **Kaartlagen → Live openbaar vervoer**. Vul het dienstadres in en activeer de gewenste lagen. Op hetzelfde apparaat opent [de lokale OV-link](https://yvluxemburg.github.io/ovd-od-web/?ov=local) de kaart met beide lagen ingeschakeld. De browser kan toestemming voor toegang tot het lokale netwerk vragen.

Voor publieke hosting kun je de container in deze map bouwen. Koppel de HTTP-poort van de container aan de HTTPS-ingang van de host en stel het door de host toegewezen adres in als GitHub Actions-repositoryvariabele `VITE_TRANSIT_URL`. De dienst gebruikt `PORT` van de host, met 8787 als standaardwaarde.

[Open Render om de gratis OV-datadienst te publiceren](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fyvluxemburg%2Fovd-od-web). De configuratie staat in `render.yaml`. Na een periode zonder verkeer gaat de gratis dienst slapen. De eerstvolgende aanvraag start de dienst weer op.

De browserherkomst voor CORS staat standaard op `https://yvluxemburg.github.io`. Stel `OVD_TRANSIT_ORIGIN` in voor een andere host of voor Vite op localhost. `OVD_TRANSIT_USER_AGENT` kan worden ingesteld op een eigen herkenbare naam met contactadres.

De buslaag combineert [NDOV KV6](https://govi.nu/realtime.html) met [OVapi GTFS-Realtime](https://gtfs.ovapi.nl/nl/) en de routetabel uit dezelfde GTFS-publicatie. OVapi wordt om de 30 seconden bevraagd en bepaalt welke ritten buslijnen zijn. Bij een exacte overeenkomst op exploitatiedag, vervoerder, lijncode en ritnummer gebruikt de dienst een nieuwere KV6-positie. De dienst publiceert die posities binnen twee seconden en gebruikt OVapi bij ontbrekende KV6-gegevens. Busposities ouder dan twee minuten vallen weg.

De treinlaag gebruikt de openbare [NDOV-treinfeed](https://govi.nu/realtime.html) voor NS-materieel. De dienst verwerkt nieuwe berichten zodra ze binnenkomen en kiest per trein de meest recente GPS-positie uit de rijtuigen. Posities ouder dan 90 seconden vallen weg. Het tijdstip op de kaart is het tijdstip van de GPS-meting.

De kaart controleert elke vijf seconden of er een nieuwe positie is. De OVapi-bron wordt centraal om de 30 seconden bevraagd. De treinroute komt uit de [geplande IFF-dienstregeling](https://data.ndovloket.nl/ns/) wanneer het ritnummer en de kalender één route opleveren. De buskaart toont het lijnnummer en de beschikbare lijnomschrijving van OVapi.
