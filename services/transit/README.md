# OV-datadienst

De kaart op GitHub Pages leest twee JSON-eindpunten van deze dienst. De dienst ontvangt alleen verzoeken voor `/bus` en `/train`. De kaart stuurt geen kaartcoördinaten of incidentgegevens mee.

1. Installeer Python 3.10 of hoger en voer `python -m pip install -r services/transit/requirements.txt` uit.
2. Stel `OVD_NS_KEY` als omgevingsvariabele in voor de NS Virtual Train API. Vraag toegang aan in het [NS API Developer Portal](https://apiportal.ns.nl/). Bussen vereisen geen sleutel.
3. Start `python services/transit/relay.py`. De dienst luistert standaard op `127.0.0.1:8787`. Publiceer de dienst voor andere apparaten via HTTPS met een reverse proxy en begrens de verkeerstoegang volgens de gebruiksvoorwaarden van de bronhouders.
4. Open **Kaartlagen → Live openbaar vervoer**. Vul het dienstadres in en activeer de gewenste lagen. Voor lokaal gebruik op hetzelfde apparaat kun je `http://127.0.0.1:8787` proberen. Browsers kunnen daarvoor toestemming vragen of lokale toegang blokkeren. Voor een standaardadres bij de webbuild stel je de publieke URL in als GitHub Actions-repositoryvariabele `VITE_TRANSIT_URL`.

De browserherkomst voor CORS staat standaard op `https://yvluxemburg.github.io`. Stel `OVD_TRANSIT_ORIGIN` in voor een andere host of voor Vite op localhost. `OVD_TRANSIT_USER_AGENT` kan worden ingesteld op een eigen herkenbare naam met contactadres.

De buslaag gebruikt [OVapi GTFS-Realtime](https://gtfs.ovapi.nl/nl/) via [openOV](https://openov.nl/) (CC0). De dienst koppelt de realtime posities aan het routetype in `routes.txt` van dezelfde GTFS-publicatie. De eerste verwerking vereist een tijdelijke download van het landelijke GTFS-archief. De dienst vernieuwt de kaartposities om de 30 seconden en sluit busposities ouder dan twee minuten uit. Treinposities komen uit de NS Virtual Train API en worden om de 15 seconden opgehaald. Bij NS is het getoonde tijdstip de ophaaltijd. Het aanbod hangt af van de voertuigen die de bron publiceert.
