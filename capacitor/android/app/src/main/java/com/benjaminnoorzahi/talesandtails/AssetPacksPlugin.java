package com.benjaminnoorzahi.talesandtails;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.assetpacks.AssetPackLocation;
import com.google.android.play.core.assetpacks.AssetPackManager;
import com.google.android.play.core.assetpacks.AssetPackManagerFactory;
import java.util.Collections;

/** Play Asset Delivery: per-language audio packs (lang_sv, lang_en, ...). */
@CapacitorPlugin(name = "AssetPacks")
public class AssetPacksPlugin extends Plugin {

    private AssetPackManager manager() {
        return AssetPackManagerFactory.getInstance(getContext());
    }

    @PluginMethod
    public void getPackPath(PluginCall call) {
        String pack = call.getString("pack");
        JSObject ret = new JSObject();
        if (pack == null) { call.reject("pack saknas"); return; }
        AssetPackLocation loc = manager().getPackLocation(pack);
        if (loc != null && loc.assetsPath() != null) {
            ret.put("path", loc.assetsPath());
        } else {
            ret.put("path", JSObject.NULL);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void fetchPack(PluginCall call) {
        String pack = call.getString("pack");
        if (pack == null) { call.reject("pack saknas"); return; }
        manager().fetch(Collections.singletonList(pack));
        JSObject ret = new JSObject();
        ret.put("started", true);
        call.resolve(ret);
    }
}
