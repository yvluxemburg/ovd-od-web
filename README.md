# OvD-OD 2.0

Nederlandstalige PWA voor de operationele omgevingskaart en lokale demonstratieregistratie. De applicatie opent rond Utrecht. De productieversie draait statisch op GitHub Pages of iedere andere HTTPS-host.

## Lokaal starten

Vereisten: Node.js 24 en pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open de URL die Vite toont. Test de productie-PWA en een repositorypad met:

```sh
pnpm build
node scripts/preview.mjs
```

Open daarna `http://127.0.0.1:4173/ovd-od/`. De serviceworker wordt alleen in productiebuilds geregistreerd. Locatievoorzieningen en installatie zijn afhankelijk van de browser en vereisen HTTPS of localhost.

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
```

Op Windows is een geïnstalleerde Edge bruikbaar met `$env:OVD_TEST_BROWSER='msedge'` voorafgaand aan de browserchecks.

## Publiceren

De [Pages-handleiding](docs/github-pages.md) bevat de instelstappen. Deze werkmap is zonder Git-remote aangeleverd. Er is geen publieke deployment of URL vastgesteld.

## Documentatie

- [Gebruikershandleiding en functies](docs/gebruik.md)
- [Beheer en architectuur](docs/beheer.md)
- [Databronnen, endpoints, licenties en dekking](docs/bronnen.md)
- [Operationele analyse, nieuwe kaartlagen en ontwikkelfasen](docs/operationele-uitbreiding.md)
- [Android-migratie en uitbreidingen](docs/migratie.md)
- [Acceptatie en beperkingen](docs/acceptatie.md)
- [Privacy en beveiliging](SECURITY.md)
- [Changelog](CHANGELOG.md)

Gebruik uitsluitend fictieve testregistraties. Kaart- en weerinformatie worden, indien beschikbaar, rechtstreeks bij de echte bron opgehaald.
