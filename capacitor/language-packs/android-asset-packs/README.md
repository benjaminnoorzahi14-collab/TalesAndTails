# Play Asset Delivery — mall

Ett asset pack per språkdel (18 st). I Android-projektet (skapas av
`npx cap add android`) läggs varje pack som en egen modul. Mall för
ett pack, t.ex. `lang_sv_full`:

```
android/
  lang_sv_full/
    build.gradle
    src/main/assets/        <- ljudfilerna för paketet
```

`android/lang_sv_full/build.gradle`:

```gradle
plugins {
    id 'com.android.asset-pack'
}

assetPack {
    packName = "lang_sv_full"
    dynamicDelivery {
        deliveryType = "on-demand"   // free-paketen: "fast-follow"
    }
}
```

Och i `android/settings.gradle` inkluderas varje pack-modul, samt i
app-modulens `build.gradle`:

```gradle
android {
    assetPacks = [":lang_sv_free", ":lang_sv_full", /* … alla 18 … */]
}
```

Nedladdning i appen sker via AssetPackManager bakom samma gränssnitt
som `src/language-packs/manager.ts` (TODO vid bygge: litet
native-lager eller befintligt Capacitor-plugin för PAD).

TODO(vid bygge): kontrollera aktuella storleksgränser för asset packs
och basmodul i Play Console-dokumentationen innan första uppladdningen.
