# Tales & Tails

Barnapp: 9 djur berättar sagor från sina länder på 9 språk.
450 sagor, 45 gratis utan konto, resten engångsköp 99 kr
(`tales_unlock_all`) bakom föräldralås. Inga annonser.

- Bundle ID / package: `com.benjaminnoorzahi.talesandtails`
- Capacitor-projektet ligger i `capacitor/` (iOS-projekt i
  `capacitor/ios/App`, version 1.0).
- iOS-bygge till TestFlight: GitHub Actions-workflowen
  `.github/workflows/ios-testflight.yml` (körs vid push till
  `main` eller manuellt via Actions → Run workflow). Kräver
  repo-secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`.
- Ljudpaket (AAC .m4a, ett zip per språk) hostas separat och
  laddas ner av appen; bas-URL i Info.plist
  (`TalesAudioPackBaseURL`) måste peka på riktig hosting.
- Android: AAB i Google Play stängt test (alpha). Android-
  språkpaket och signeringsnycklar ligger medvetet utanför repot.
