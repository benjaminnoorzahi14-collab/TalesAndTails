# Köp och Återställ köp — flöden

Produkt: `tales_unlock_all`, non-consumable engångsköp, **99 kr**.
45 sagor gratis utan köp; köpet låser upp alla 450. Inga annonser,
inga prenumerationer, inga konton i appen.

**Testupplåsningen från demon (mattespärr + lokal flagga) finns inte
i paketeringen.** Mattespärren är bara föräldralås framför köp- och
supportknappar. Upplåsning kräver alltid ett kvitto som servern
verifierat mot Apple/Google.

## Köpflöde

1. Föräldern passerar föräldralåset och ser köpsidan. Priset visas
   från butiken (`getProductInfo().priceDisplay`, t.ex. "99,00 kr") —
   aldrig hårdkodat, så lokal valuta/ändringar följer med.
2. `buyUnlockAll()` (`src/iap/store.ts`) startar StoreKit 2 (iOS)
   eller Play Billing (Android) via pluginet `plugins/tales-iap`.
3. Butiken returnerar kvittobevis: iOS = transaktionens JWS,
   Android = purchaseToken.
4. Appen skickar beviset till verifieringsservern (`server/`), som
   kontrollerar det mot Apple (certifikatkedja + signatur + bundle/
   produkt) respektive Google (Play Developer API).
5. Först vid `entitled: true` sätts entitlement på enheten
   (`src/iap/entitlement.ts`, cache för offline-lyssning).
6. Android: köpet bekräftas (acknowledge) efter verifiering —
   annars återbetalar Google automatiskt efter 3 dagar. Servern
   bekräftar också som extra säkerhet.
7. Avbrutet köp = tyst tillbaka till köpsidan. Väntande köp
   (Ask to Buy / fördröjd betalning) = meddelande till föräldern;
   appen kontrollerar igen vid nästa appstart.

## Återställ köp

- Knappen "Återställ köp" på köpsidan, bakom föräldralås.
  **Krävs av Apple** för non-consumable-köp.
- `restorePurchases()`: iOS `AppStore.sync()` +
  `Transaction.currentEntitlements`; Android
  `queryPurchasesAsync(INAPP)`. Bevisen serververifieras som vid köp.
- Fungerar på ny telefon med samma Apple-ID/Google-konto — köpet
  följer butikskontot, inte enheten. Familjedelning: non-consumable
  kan delas via Apple Family Sharing om det aktiveras i
  App Store Connect (TODO(Benjamin): beslut vid app-posten).
- Hittas inget köp: tydligt meddelande ("Inget köp hittades på det
  här kontot") utan att låsa upp något.

## Vid appstart

`refreshEntitlementOnLaunch()`: cachen används direkt (offline ska
fungera — barn på flyget), sedan omverifieras tyst mot butik +
server. Återbetalt/återkallat köp -> cachen rensas och appen går
tillbaka till 45 gratis sagor. Offline -> cachen behålls.

## Vad som kräver Benjamins konton

| Steg | Var | Vad |
|---|---|---|
| App-post + bundle id | App Store Connect | Skapa appen, bekräfta bundle id |
| Köpprodukt 99 kr | App Store Connect | Non-Consumable `tales_unlock_all`, pris, lokalisering |
| Bank/skatt + Small Business Program | App Store Connect | Utan detta kan inget säljas (15 % i stället för 30 %) |
| Sandbox-testkonto | App Store Connect | Testa köp/återställning före inlämning |
| App-post + package name | Play Console | Skapa appen, bekräfta package name |
| Köpprodukt 99 kr | Play Console | In-app product `tales_unlock_all`, aktivera |
| Bankuppgifter | Play Console | För utbetalning |
| Service account | Google Cloud + Play Console | Serververifiering av Android-köp (JSON-nyckel till serverns miljö) |
| Licensierade testkonton | Play Console | Testa köp före publicering |
| Stängt test | Play Console | 12 testare i 14 dagar före publicering |

Inget av detta är gjort ännu och inget är inskickat till butikerna.
