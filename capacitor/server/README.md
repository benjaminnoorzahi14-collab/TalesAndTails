# Verifieringsserver — Tales & Tails

Liten Node-funktion (inga beroenden, Node 20+) som verifierar
Apple/Google-kvitton innan appen låser upp `tales_unlock_all` (99 kr).

```
POST /verify
{ "platform": "ios"|"android", "productId": "tales_unlock_all",
  "proof": "<JWS eller purchaseToken>", "transactionId": "…" }
-> { "entitled": true|false, "productId": …, "platform": …,
     "transactionId": …, "verifiedAt": …, "reason": … }
```

- **iOS** (`src/apple.ts`): StoreKit 2-transaktionens JWS verifieras
  mot Apple Root CA - G3 (certifikatkedja + ES256-signatur), bundle
  id, produkt och återkallelse kontrolleras. Kräver inga hemligheter.
- **Android** (`src/google.ts`): purchaseToken kontrolleras mot Play
  Developer API med ett service account; köpet bekräftas
  (acknowledge) server-side som extra säkerhet.
- Tillståndslös: inga användarkonton, ingen databas. Butikskontot är
  sanningskällan; "Återställ köp" verifierar om.

## Köra

```bash
cp .env.example .env   # fyll i värdena (se TODO:erna i filen)
npm start              # node --experimental-strip-types src/index.ts
npm test
```

## TODO innan drift

- [ ] `APPLE_ROOT_CA_PEM`: hämta Apple Root CA - G3 från
      apple.com/certificateauthority och lägg i miljön.
- [ ] `GOOGLE_SERVICE_ACCOUNT_JSON_B64`: **kräver Benjamins konton**
      (Google Cloud service account + behörighet i Play Console).
- [ ] Bundle id / package name bekräftade mot butiksposterna.
- [ ] Driftsätt bakom https, sätt `VERIFY_URL` i
      `../src/iap/store.ts`, lägg till rate limiting.
- [ ] Valfritt senare: App Store Server Notifications V2 +
      Real-time Developer Notifications för återbetalningar i
      realtid (kräver .p8-nyckel från App Store Connect resp.
      Pub/Sub i Google Cloud — Benjamins konton). Tills dess
      upptäcks återbetalningar vid appstartens omverifiering.
- [ ] Logga aldrig proof/purchaseToken i klartext.
