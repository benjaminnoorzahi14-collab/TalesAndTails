# Tales & Tails — iOS-bygge utan Mac (27 december 2026)

iOS-projektet finns i `../ios/App` (Capacitor 9, bundle id
`com.benjaminnoorzahi.talesandtails`, team `5V8NT83SB3`, namn
Tales & Tails, ikon från 9-djursloggan, StoreKit 2-plugin för
`tales_unlock_all` bakom föräldralås + Återställ köp, ljudpaket
AAC/.m4a via AssetPacks-pluginet). Det kan inte kompileras på
denna Linux-VM (ingen Xcode) — bygget körs på en moln-Mac.

## Rekommenderad väg: GitHub Actions (gratis för publikt repo)

Mac-runners ingår i GitHub Actions (10x minutpris på privata
repon; publikt repo = gratis). Repot kan vara privat om Benjamin
hellre vill — då räcker gratiskvoten ändå långt för enstaka byggen.

### Benjamin gör en gång (~15 min, inget klistras i chatten)

1. **Skapa App Store Connect API-nyckel:**
   appstoreconnect.apple.com → **Users and Access** → fliken
   **Integrations** → **App Store Connect API** → **+** →
   namn `Tales Upload`, roll **App Manager** → **Generate**.
   - Ladda ner `.p8`-filen (går bara att ladda ner EN gång — spara
     den säkert, t.ex. i lösenordshanteraren).
   - Notera **Key ID** (10 tecken, står vid nyckeln) och
     **Issuer ID** (UUID högst upp på sidan).
   - Skicka ALDRIG .p8-innehållet i chatten.
2. **GitHub-repo:** skapa repo (t.ex. `tales-and-tails`), Atlas
   pushar `capacitor/`-mappen dit (workflow-filen i
   `ios-ci/.github/workflows/` kopieras till repots rot
   `.github/workflows/`; justera `working-directory`/sökvägar om
   repot läggs upp annorlunda).
3. **Secrets i repot:** GitHub → repo → **Settings → Secrets and
   variables → Actions → New repository secret**, tre stycken:
   - `ASC_KEY_ID` = Key ID
   - `ASC_ISSUER_ID` = Issuer ID
   - `ASC_KEY_P8` = hela innehållet i .p8-filen (öppna i
     textredigerare, kopiera allt inkl. BEGIN/END-raderna,
     klistra in direkt i GitHub — aldrig i chatten)
4. **Kör bygget:** repo → **Actions → iOS TestFlight → Run
   workflow**, build number 1 (öka vid varje uppladdning).
   Workflowen arkiverar med automatisk signering via API-nyckeln
   och laddar upp till TestFlight.
5. I App Store Connect dyker bygget upp under **TestFlight**
   efter Apples bearbetning (ofta 5–30 min). Lägg till Benjamin
   som intern testare och prova på iPhone: ljudpaket-nedladdning,
   gratis sagor, köp i Sandbox, Återställ köp.

### Alternativ: Codemagic

`codemagic.yaml` i samma mapp. Kräver Codemagic-konto kopplat
till repot + samma API-nyckel inlagd som integration `tales_asc`
i Codemagics gränssnitt. Gratisnivån har macOS-minuter varje månad.

## Ljudpaket på iOS — viktigt beslut

- iOS/WKWebView spelar **inte** Ogg Opus (Android-formatet).
  iOS-paketen är därför **AAC .m4a** (`../ios-audio-packs/`,
  lang_<kod>.zip per språk).
- Appen laddar ner valt språk en gång (AssetPacks-pluginet),
  sedan offline. Nedladdningsadressen står i Info.plist:
  `TalesAudioPackBaseURL` — **platshållare, måste bytas** mot
  riktig hosting innan TestFlight-test av ljud, t.ex.
  Cloudflare R2 (gratis 10 GB, ingen egress-kostnad) eller
  GitHub Releases. Atlas laddar upp zip-filerna när hosting
  finns; Benjamin skapar kontot.
- Alternativ utan egen hosting: Apple On Demand Resources
  (Apple hostar, ODR-taggar per språk) — kräver Xcode-arbete
  med asset-taggar i projektet och gör CI-bygget tyngre;
  rekommenderas inte som första väg.
- Storlek: basappen ~15 MB (text/data/ikon). Varje språkpaket
  laddas separat, så App Store-gränser för initial nedladdning
  är inget problem.

## Kända begränsningar före inlämning

1. Webbappen saknar ännu ordkort/alfabet, sök/filter, sömntimer
   från demon (samma som Android-versionen).
2. Serververifiering av köp ej driftsatt — StoreKit 2 verifierar
   lokalt; servern i `../server/` kopplas in före skarp lansering.
3. Skärmbilderna är mockups — ta riktiga från TestFlight-bygget.
4. Första CI-bygget kan behöva småfixar (signering/SPM) som bara
   syns på Mac-runnern; Atlas läser loggen och rättar.
