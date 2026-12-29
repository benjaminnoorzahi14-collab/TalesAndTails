#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>
CAP_PLUGIN(TalesAudioPlugin, "AssetPacks",
           CAP_PLUGIN_METHOD(getPackPath, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(fetchPack, CAPPluginReturnPromise);
)
