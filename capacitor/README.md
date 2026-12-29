# Tales & Tails — Capacitor-paketering

Förberedd 25 december 2026, så långt det går **utan Benjamins konton**.
Inget är inskickat till Apple/Google, inga inloggningar har gjorts,
demon (artefakten `barn-app-demo`) är orörd och ljudmasters i
`~/barn-work/audio-40k-backup/` är orörda.

Appen: 9 djur, 450 sagor, berättarröst på 9 språk. **45 sagor gratis**
(5 per djur) + ordkort/alfabet utan inloggning. Resten låses upp med
**ett engångsköp, 99 kr** (`tales_unlock_all`, non-consumable), bakom
föräldralås. Inga annonser, inga prenumerationer, inga konton.
**Demons testupplåsning följer inte med** — upplåsning kräver alltid
serververifierat kvitto.

## Struktur

```
capacitor/
  package.json            Capacitor 9, plugin-beroenden
  capacitor.config.ts     appId/appName (appId ska bekräftas, se TODO)
  src/
    iap/store.ts          köp + återställ + appstartskontroll
    iap/entitlement.ts    cache av serververifierat köp, 45-gratis-regeln
    language-packs/manager.ts   språkpaket: hämta/cache/offline
  plugins/tales-iap/      eget Capacitor-plugin
    src/                  TS-definitioner (+ webb: köp otillgängligt)
    ios/Plugin/           StoreKit 2 (Swift)
    android/…/            Play Billing (Kotlin)
  server/                 kvittoverifiering (Node, inga beroenden)
    src/apple.ts          JWS mot Apple Root CA - G3
    src/google.ts         Play Developer API + acknowledge
    src/index.ts          POST /verify
    test/                 enhetstester (inkl. "påhittad JWS nekas")
  language-packs/
    manifest.example.json   9 språk, ~130 MB/språk
    scripts/build-language-packs.sh   AAC-export -> paket + manifest
    android-asset-packs/    Play Asset Delivery-mall
  docs/
    sprakpaket.md         PAD / ODR / CDN-plan
    kop-och-aterstall.md  köp- och återställflöden + kontolista
```

## Byggsteg (när webbappens kod kopplas in)

Förutsättningar: Node 20+, Xcode (iOS, kräver Mac) respektive
Android Studio. iOS-bygge/signering kräver Benjamins Apple-konto.

```bash
cd capacitor
npm install
npm run typecheck
npm run server:test

# 1. Koppla webbappen: sätt webDir i capacitor.config.ts till
#    React-byggets dist-mapp och bygg den. Ta bort demons
#    testupplåsning ur webbkodens paketeringsgren — köpsidan ska
#    anropa src/iap/store.ts (buyUnlockAll/restorePurchases) bakom
#    föräldralåset, priset från getProductInfo().priceDisplay.
# 2. Språkpaket från AAC-export (läs docs/sprakpaket.md först;
#    ryska efter CC0-nyinspelningen):
language-packs/scripts/build-language-packs.sh <aac-katalog> language-packs/output
# 3. Native-projekt:
npx cap add ios
npx cap add android
npx cap sync
# 4. iOS: öppna i Xcode, sätt signing team (Benjamins konto),
#    markera ljudfiler med ODR-taggar lang_<kod>_free/_full.
#    Android: lägg till asset-pack-modulerna (mall i
#    language-packs/android-asset-packs/), signeringsnyckel.
# 5. Server: driftsätt server/ bakom https, sätt VERIFY_URL i
#    src/iap/store.ts (se server/README.md).
# 6. Testa köp i Sandbox (iOS) / licensierade testkonton (Android),
#    inklusive Återställ köp på "ny" enhet och offline-lyssning.
```

## Vad som kräver Benjamins konton (inget av detta är gjort)

Se tabellen i `docs/kop-och-aterstall.md`. Kort:

- **App Store Connect:** app-post + bundle id, köpprodukten
  `tales_unlock_all` 99 kr, bank/skatt, Small Business Program,
  Sandbox-testkonto, signing team i Xcode.
- **Play Console:** app-post + package name, köpprodukten 99 kr,
  bankuppgifter, service account för serververifiering,
  licensierade testkonton, stängt test (12 testare, 14 dagar).
- **Beslut:** bekräfta appId (`com.benjaminnoorzahi.talesandtails`
  är ett förslag), Family Sharing på/av, språkpaket via butikernas
  hosting (rekommenderat) eller egen CDN, var verifieringsservern
  ska drivas.

## Övriga TODO vid bygge

- Ryska rösten: nyinspelning med CC0 (denis/dmitri) före paketbygge.
- Kontrollera villkoren för den inbyggda talsyntesens ljud
  (en/es/ar/de/hi/zh) för kommersiell appförsäljning.
- Verifiera aktuella storleksgränser för Play Asset Delivery och
  iOS On Demand Resources, samt senaste Play Billing-version.
- Integritetspolicy på publik webbsida (text klar i
  `../paketering-status.md`), skärmbilder från paketerad app.

## iOS (27 december 2026)

`ios/App` skapat med `npx cap add ios`: bundle id
com.benjaminnoorzahi.talesandtails, team 5V8NT83SB3, ikon från
9-djursloggan, PrivacyInfo (ingen data), StoreKit 2-plugin +
ljudplugin (AAC-paket, samma AssetPacks-gränssnitt som Android).
Bygge utan Mac: se `ios-ci/README.md` (GitHub Actions/Codemagic,
App Store Connect API-nyckel). Metadata: `ios-ci/app-store-metadata-checklista.md`.
