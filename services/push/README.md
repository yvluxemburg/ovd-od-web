# GRIP-pushdienst

De PWA blijft op GitHub Pages. Deze aparte Cloudflare Worker haalt via een Cron Trigger elke twee minuten openbare P2000-meldingen op. Een SQLite Durable Object bewaart de webpushabonnementen. De dienst ontvangt geen incidentdossiers of GPS-locaties van gebruikers.

## Publiceren

1. Meld Wrangler aan bij het Cloudflare-account voor de app.
2. Controleer `APP_ORIGIN` en `VAPID_SUBJECT` in [wrangler.jsonc](wrangler.jsonc).
3. Voer vanaf de hoofdmap `pnpm install --frozen-lockfile` en `pnpm dlx wrangler@4.171.1 deploy --config services/push/wrangler.jsonc` uit.
4. Configureer `VAPID_PUBLIC_KEY` en `VAPID_PRIVATE_KEY` in de Worker als secrets. Het zijn de Base64URL-waarden van de ongecomprimeerde P-256-publieke sleutel (65 bytes) en de privésleutel (32 bytes). Gebruik bij een update hetzelfde sleutelpaar, anders moeten apparaten zich opnieuw aanmelden.
5. Stel in de GitHub-repository de Actions-variabele `VITE_PUSH_URL` in op de HTTPS-origin van deze Worker. Start een nieuwe Pages-build.
6. Open de gepubliceerde PWA, kies **P2000 → GRIP-pushmeldingen**, selecteer provincie en niveau, zet meldingen aan en stuur een testmelding.

`GET /health` geeft `{"configured":true}` terug wanneer de twee VAPID-sleutels aanwezig zijn. Het abonnement en de sleutel voor toestelbeheer staan los van de incidentopslag. De beheer-API is beperkt tot de app-origin en een willekeurige apparaatcode. De Worker staat alleen bekende HTTPS-pushdiensten toe.

## Bronnen en gedrag

- De Worker vraagt [Zwaailicht.nl](https://zwaailicht.nl/api) om recente meldingen met incidenttype `major` en controleert het expliciete `grip_level` in de detailgegevens. De naam van een incidentcluster wordt gebruikt om herkenbare oefeningen of systeemtests over te slaan. De bron kan oefeningen en andere situaties onvolledig herkennen.
- De Worker bepaalt de provincie met een puntbevraging op [Kadaster · PDOK, bestuurlijke gebieden](https://www.pdok.nl/ogc-apis/-/article/bestuurlijke-gebieden). De gebruikte locatie komt uit de publieke bron, die deze kan benaderen.
- Binnen een door de bron gekoppeld cluster verzendt de Worker alleen het eerste niveau en hogere niveaus. Als er geen broncluster is, dedupliceert de dienst op de individuele melding.
- [Zwaailicht.nl-voorwaarden](https://zwaailicht.nl/voorwaarden) vragen per item om een bronlink. De melding vermeldt Zwaailicht.nl, heeft waar ondersteund een bronactie en opent standaard het item met een bronlink in OvD-OD.
- Pushabonnementen worden verwijderd bij expliciet afmelden of een permanent verlopen abonnement. De Worker verwijdert tijdelijke verzendregistraties en GRIP-gebeurtenissen na 24 uur. De demonstratie ondersteunt maximaal honderd ingeschreven apparaten.
- Dit is een aanvullende signalering met een openbare bron. Gebruik de officiële alarmeringskanalen voor inzetbeslissingen of noodmeldingen.

## Lokaal testen

`pnpm test` controleert de verwerking van GRIP-bronvelden. `pnpm dlx wrangler@4.171.1 deploy --dry-run --config services/push/wrangler.jsonc` controleert de bundeling. Voor lokale HTTP-tests kun je Wrangler met `dev --test-scheduled` starten. Zet dan uitsluitend lokaal `ALLOW_LOCAL_ORIGIN=true` en bouw de frontend met `VITE_PUSH_URL=http://127.0.0.1:8787`. Zet lokale testgeheimen in `.dev.vars`, die buiten Git blijft.
