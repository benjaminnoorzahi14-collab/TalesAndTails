# Tales & Tails — App Store-metadata, checklista

Status 27 december 2026: app-post + IAP `tales_unlock_all` 99 kr
finns, avtal/bank/skatt/DSA klara. Inget inskickat.

## Redo / förberett
- [x] Namn: Tales & Tails · Bundle ID com.benjaminnoorzahi.talesandtails
- [x] IAP: tales_unlock_all, non-consumable, 99 kr, Family Sharing på
- [x] Integritetspolicy-URL: https://sites.google.com/view/tales-tails-integritetspolicy
- [x] Ikon 1024x1024 från 9-djursloggan (i projektet)
- [x] PrivacyInfo.xcprivacy: ingen spårning, ingen datainsamling
- [x] Skärmbilder (mockups, 1290x2796): ../skarmbilder/01–06
      — ersätt med riktiga från TestFlight före inlämning
- [x] StoreKit-konfiguration för lokalt test: ios/App/App/TalesAndTails.storekit

## Att fylla i App Store Connect (Atlas kan göra i webbläsaren)
- [ ] Primär kategori: Education (Utbildning); sekundär: Books eller Entertainment
- [ ] Underrubrik (sv): "Sagor på 9 språk för barn" (max 30 tecken)
- [ ] Beskrivning sv + en (texter i ../paketering-status.md)
- [ ] Nyckelord: sagor,barn,godnattsaga,språk,djur,berättelser,lyssna
- [ ] Support-URL: integritetspolicysidan eller mailto-sida; supportmejl Benjamin.noorzahi@gmail.com
- [ ] Marknadsförings-URL: valfri (kan lämnas tom)
- [ ] Åldersgräns-frågeformulär: allt "None/No" → 4+
- [ ] Kids Category: överväg "Made for Ages 5 & Under" eller 6–8.
      OBS: Kids Category kräver att appen inte har externa länkar/
      köp utan föräldralås (vi har föräldralås), ingen tredjeparts-
      reklam/analys (vi har ingen). Vanlig kategori + 4+ är enklare
      och säkrare första gången; Kids ger synlighet men strängare granskning.
- [ ] App Privacy: "Data Not Collected" (inga datatyper kryssas)
- [ ] Pris: Gratis (köp i appen 99 kr)
- [ ] Tillgänglighet: alla länder (som IAP:en, 175)
- [ ] DSA: non-trader (redan valt)
- [ ] Export compliance: ITSAppUsesNonExemptEncryption=false (i Info.plist)

## Granskningsnoteringar (klistra in i Review Notes)
" Tales & Tails is a children's story app. 45 of 450 stories are
free without login. The remaining stories unlock with one
non-consumable in-app purchase (tales_unlock_all, 99 SEK) behind
a parental maths gate; Restore Purchases is next to it, also
behind the gate. No ads, no tracking, no accounts, no external
links in child mode. Story audio downloads per language on first
use (Wi-Fi recommended) and then works offline. To test the
purchase, tap 'Lås upp alla 450 sagor' on the home screen, solve
the maths question, and complete the Sandbox purchase. "

## Före inlämning
- [ ] TestFlight-bygge testat på riktig iPhone (ljud, köp, återställ)
- [ ] Riktiga skärmbilder (6,7" + 6,5" om Apple kräver; iPad om
      TARGETED_DEVICE_FAMILY 1,2 behålls — annars sätt iPhone-only)
- [ ] Ljudpaket-hosting live + TalesAudioPackBaseURL uppdaterad
- [ ] IAP-skärmbild för granskning (köpsidan bakom föräldralås)
- [ ] Small Business Program: beslut inväntas (15 % i stället för 30 %)
