# Språkpaket — plan

Utgångsläge (från `../paketering-status.md`): 4 050 inspelningar,
AAC totalt ~1,18 GB, alltså **~130 MB per språk** (450 sagor).
Det får inte vara en enda nedladdning: Google Plays basmodul är
begränsad (500 MB) och föräldrar laddar inte ner en 1 GB barnapp.

## Uppdelning

| Del | Innehåll | Storlek (ca) | När hämtas den |
|---|---|---|---|
| Basappen | UI, bilder, ordkort, alfabet + 45 gratis sagors ljud på svenska och engelska | ljud ~26 MB | Installation |
| Gratis-paket per språk (`lang_<kod>_free`) | 45 gratis sagor på ett språk | ~13 MB | När familjen väljer språket |
| Full-paket per språk (`lang_<kod>_full`) | Resterande 405 sagor på ett språk | ~117 MB | Efter köp, eller i förväg på wifi bakom föräldralås |

Per språk totalt ~130 MB; alla 9 språk ~1,18 GB — men ingen familj
behöver ladda ner mer än de språk de använder.

Ungefärliga storlekar per språk (AAC, proportionellt mot masters):
sv 121 MB, en 117 MB, fa 111 MB, ar 147 MB, es 138 MB, de 131 MB,
ru 139 MB, hi 138 MB, zh 138 MB. Exakta siffror sätts av
byggskriptet i manifestet.

**Ryska:** paketet byggs först efter nyinspelningen med CC0-röst
(denis/dmitri) — irina-röstens licens är oklar och får inte skeppas.

## Android: Play Asset Delivery

- Basmodulen = basappen ovan.
- Ett asset pack per språkdel: `lang_sv_free`, `lang_sv_full`, …
  (18 pack, mall i `../language-packs/android-asset-packs/`).
- `free`-pack: `fast-follow` eller `on-demand`.
- `full`-pack: `on-demand`, hämtas via AssetPackManager efter köp
  (eller förhämtas på wifi när föräldern väljer det).
- TODO(vid bygge): kontrollera aktuella storleksgränser för asset
  packs i Play Console-dokumentationen och att totalen ryms.
- Kräver AAB-uppladdning (standard) och ett litet native-lager
  (AssetPackManager) bakom samma gränssnitt som
  `src/language-packs/manager.ts`.

## iOS: On Demand Resources (ODR)

- En ODR-tagg per språkdel: `lang_sv_free`, `lang_sv_full`, …
- Xcode: markera ljudfilerna med taggarna; appen begär taggen via
  `NSBundleResourceRequest` när språket väljs / efter köp.
- Apple hostar paketen; nedladdade resurser kan rensas av systemet
  vid platsbrist, så appen måste kunna hämta om (manager.ts hanterar
  "saknas -> hämta igen").
- TODO(vid bygge): kontrollera aktuella ODR-gränser (paketstorlek,
  total) i App Store Connect-dokumentationen.

## Alternativ: egen nedladdning (CDN)

`src/language-packs/manager.ts` implementerar redan den gemensamma
logiken mot ett manifest (`language-packs/manifest.example.json`):
hämta fil för fil med parallellitet, progress, checksumma och
offline-cache i appens datamapp. Den kan användas:

1. som fallback om ODR/PAD strular vid bygget, eller
2. som enda väg på båda plattformar (enklare kod, men vi betalar
   bandbredd och behöver en filserver/CDN — TODO(Benjamin): val +
   eventuell kostnad; butikernas hosting är gratis).

Rekommendation: börja med butikernas egna paket (PAD + ODR, gratis
hosting), behåll manifest/manager som gemensamt gränssnitt och
fallback. Beslutet tas vid första riktiga bygget utifrån uppmätta
storlekar.

## Regler

- Nedladdning av ett språkpaket kräver aldrig köp i sig;
  entitlement (serververifierat köp) styr vilka sagor som får spelas.
  `full`-paket hämtas ändå först efter köp för att spara familjens
  datautrymme.
- Stora nedladdningar: fråga föräldern / vänta på wifi om möjligt,
  visa progress på ett barnvänligt sätt ("Djuren packar väskan…").
- Offline efter nedladdning: allt nedladdat ska fungera utan nät.
- Masters i `~/barn-work/audio-40k-backup/` rörs aldrig av
  byggskriptet — det läser en AAC-export och skriver till en separat
  output-mapp.
