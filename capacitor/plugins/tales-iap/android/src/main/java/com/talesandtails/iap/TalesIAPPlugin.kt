package com.talesandtails.iap

import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams

/**
 * TalesIAP — Android-sidan, Play Billing Library.
 *
 * Produkt: `tales_unlock_all`, engångsprodukt (INAPP, non-consumable —
 * konsumeras aldrig), 99 kr.
 *
 * TODO(Benjamin-konto / Play Console):
 *  1. Skapa appen med samma package name som capacitor.config.ts (appId).
 *  2. Monetise > Products > In-app products: skapa `tales_unlock_all`,
 *     pris 99 kr, aktivera. (Priset sätts i Play Console, inte i kod.)
 *  3. Bankuppgifter för utbetalning + stängt test (12 testare, 14 dagar)
 *     innan publicering.
 *  4. Testa med licensierade testkonton (Play Console > Setup >
 *     Licence testing). Ingen testupplåsning i koden.
 *
 * Upplåsning sker aldrig här: pluginet returnerar purchaseToken,
 * servern verifierar mot Google (se ../../../../server/src/google.ts),
 * appen anropar därefter acknowledge() — obekräftade köp återbetalas
 * automatiskt av Google efter 3 dagar.
 */
@CapacitorPlugin(name = "TalesIAP")
class TalesIAPPlugin : Plugin(), PurchasesUpdatedListener {

    private var billingClient: BillingClient? = null
    private var pendingPurchaseCall: PluginCall? = null
    private var pendingProductId: String? = null

    private fun client(): BillingClient {
        billingClient?.let { return it }
        val created = BillingClient.newBuilder(context)
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder()
                    .enableOneTimeProducts()
                    .build()
            )
            .build()
        billingClient = created
        return created
    }

    /** Kör block när BillingClient är ansluten; reject:a annars. */
    private fun withConnection(call: PluginCall, block: (BillingClient) -> Unit) {
        val client = client()
        if (client.isReady) {
            block(client)
            return
        }
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    block(client)
                } else {
                    call.reject("Play Billing otillgänglig: ${result.debugMessage}")
                }
            }

            override fun onBillingServiceDisconnected() {
                // Nästa anrop försöker ansluta igen via withConnection.
            }
        })
    }

    private fun queryProduct(
        client: BillingClient,
        productId: String,
        onError: (String) -> Unit,
        onSuccess: (ProductDetails) -> Unit
    ) {
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(
                listOf(
                    QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(productId)
                        .setProductType(BillingClient.ProductType.INAPP)
                        .build()
                )
            )
            .build()
        client.queryProductDetailsAsync(params) { result, queryResult ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                onError("Kunde inte hämta produkt: ${result.debugMessage}")
                return@queryProductDetailsAsync
            }
            val details = queryResult.productDetailsList.firstOrNull()
            if (details == null) {
                onError("Produkten $productId hittades inte. Kontrollera att den är skapad och aktiverad i Play Console.")
            } else {
                onSuccess(details)
            }
        }
    }

    @PluginMethod
    fun getProduct(call: PluginCall) {
        val productId = call.getString("productId")
            ?: return call.reject("productId saknas")
        withConnection(call) { client ->
            queryProduct(client, productId, { call.reject(it) }) { details ->
                val offer = details.oneTimePurchaseOfferDetails
                call.resolve(JSObject().apply {
                    put("productId", details.productId)
                    put("priceDisplay", offer?.formattedPrice ?: "")
                    put("title", details.title)
                    put("description", details.description)
                })
            }
        }
    }

    /** Anropas bara bakom föräldralåset. */
    @PluginMethod
    fun purchase(call: PluginCall) {
        val productId = call.getString("productId")
            ?: return call.reject("productId saknas")
        withConnection(call) { client ->
            queryProduct(client, productId, { call.reject(it) }) { details ->
                val flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(
                        listOf(
                            BillingFlowParams.ProductDetailsParams.newBuilder()
                                .setProductDetails(details)
                                .build()
                        )
                    )
                    // TODO(valfritt): setObfuscatedAccountId om vi någonsin
                    // inför konton. Appen har inga konton — köpet knyts
                    // till Google-kontot.
                    .build()
                pendingPurchaseCall = call
                pendingProductId = productId
                val result = client.launchBillingFlow(activity, flowParams)
                if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                    pendingPurchaseCall = null
                    call.reject("Köpflödet kunde inte startas: ${result.debugMessage}")
                }
                // Resultatet kommer i onPurchasesUpdated.
            }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: List<Purchase>?) {
        val call = pendingPurchaseCall ?: return
        val productId = pendingProductId
        pendingPurchaseCall = null
        pendingProductId = null
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                val purchase = purchases?.firstOrNull { productId in it.products }
                when {
                    purchase == null ->
                        call.reject("Köp genomfördes men ingen transaktion returnerades")
                    purchase.purchaseState == Purchase.PurchaseState.PURCHASED ->
                        call.resolve(JSObject().apply {
                            put("status", "purchased")
                            put("proof", proofObject(purchase, productId!!))
                        })
                    purchase.purchaseState == Purchase.PurchaseState.PENDING ->
                        // T.ex. kontantbetalning/föräldragodkännande.
                        // Appen kontrollerar igen vid appstart.
                        call.resolve(JSObject().apply { put("status", "pending") })
                    else ->
                        call.reject("Okänt köptillstånd: ${purchase.purchaseState}")
                }
            }
            BillingClient.BillingResponseCode.USER_CANCELED ->
                call.resolve(JSObject().apply { put("status", "cancelled") })
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED ->
                // Redan köpt på kontot: hämta beviset via restore-vägen.
                queryOwnedPurchases(productId!!) { proofs ->
                    if (proofs.length() > 0) {
                        call.resolve(JSObject().apply {
                            put("status", "purchased")
                            put("proof", proofs.getJSONObject(0))
                        })
                    } else {
                        call.reject("Produkten ägs redan men hittades inte — prova Återställ köp")
                    }
                }
            else ->
                call.reject("Köp misslyckades: ${result.debugMessage}")
        }
    }

    @PluginMethod
    fun restorePurchases(call: PluginCall) = ownedProofs(call)

    @PluginMethod
    fun checkEntitlement(call: PluginCall) = ownedProofs(call)

    private fun ownedProofs(call: PluginCall) {
        val productId = call.getString("productId")
            ?: return call.reject("productId saknas")
        withConnection(call) {
            queryOwnedPurchases(productId) { proofs ->
                call.resolve(JSObject().apply { put("proofs", proofs) })
            }
        }
    }

    private fun queryOwnedPurchases(productId: String, done: (JSArray) -> Unit) {
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        client().queryPurchasesAsync(params) { result, purchases ->
            val proofs = JSArray()
            if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                purchases
                    .filter {
                        productId in it.products &&
                            it.purchaseState == Purchase.PurchaseState.PURCHASED
                    }
                    .forEach { proofs.put(proofObject(it, productId)) }
            }
            done(proofs)
        }
    }

    /** Anropas av appen EFTER lyckad serververifiering. */
    @PluginMethod
    fun acknowledge(call: PluginCall) {
        val token = call.getString("purchaseToken")
            ?: return call.reject("purchaseToken saknas")
        withConnection(call) { client ->
            val params = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(token)
                .build()
            client.acknowledgePurchase(params) { result ->
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    call.resolve()
                } else {
                    call.reject("Acknowledge misslyckades: ${result.debugMessage}")
                }
            }
        }
    }

    private fun proofObject(purchase: Purchase, productId: String): JSObject =
        JSObject().apply {
            put("platform", "android")
            put("productId", productId)
            put("proof", purchase.purchaseToken)
            put("transactionId", purchase.orderId ?: "")
        }
}
