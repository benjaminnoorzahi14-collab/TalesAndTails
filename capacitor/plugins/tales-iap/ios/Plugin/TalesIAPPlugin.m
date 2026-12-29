#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>

// Registrering för äldre Capacitor/CocoaPods-flöde. Med Swift Package
// Manager (standard i nya Capacitor) räcker CAPBridgedPlugin i Swift-filen;
// den här filen skadar inte och behålls för kompatibilitet.
CAP_PLUGIN(TalesIAPPlugin, "TalesIAP",
           CAP_PLUGIN_METHOD(getProduct, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(purchase, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(restorePurchases, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(checkEntitlement, CAPPluginReturnPromise);
           CAP_PLUGIN_METHOD(acknowledge, CAPPluginReturnPromise);
)
