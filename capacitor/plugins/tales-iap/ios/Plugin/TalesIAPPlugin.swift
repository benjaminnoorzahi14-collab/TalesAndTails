import Foundation
import Capacitor
import StoreKit

/**
 * TalesIAP — iOS-sidan, StoreKit 2.
 *
 * Produkt: `tales_unlock_all`, non-consumable, 99 kr.
 *
 * TODO(Benjamin-konto / App Store Connect):
 *  1. Skapa appen med samma bundle id som capacitor.config.ts (appId).
 *  2. Skapa in-app purchase: Non-Consumable, Product ID `tales_unlock_all`,
 *     pris 99 kr (prisklass sätts i App Store Connect, inte i kod).
 *  3. Fyll i bank- och skatteuppgifter + Small Business Program,
 *     annars kan produkten inte säljas.
 *  4. Testa med Sandbox-konto (App Store Connect > Users and Access >
 *     Sandbox) innan inlämning. Ingen testupplåsning i koden.
 *
 * Upplåsning sker aldrig här: pluginet returnerar transaktionens JWS,
 * servern verifierar den (se ../../server/src/apple.ts), först därefter
 * sätter appen entitlement.
 */
@objc(TalesIAPPlugin)
public class TalesIAPPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TalesIAPPlugin"
    public let jsName = "TalesIAP"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProduct", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkEntitlement", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "acknowledge", returnType: CAPPluginReturnPromise),
    ]

    // MARK: - Produktinfo

    @objc func getProduct(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId") else {
            call.reject("productId saknas")
            return
        }
        Task {
            do {
                let products = try await Product.products(for: [productId])
                guard let product = products.first else {
                    call.reject("Produkten \(productId) hittades inte. Kontrollera att den är skapad i App Store Connect och att Paid Apps-avtalet är aktivt.")
                    return
                }
                call.resolve([
                    "productId": product.id,
                    "priceDisplay": product.displayPrice,
                    "title": product.displayName,
                    "description": product.description,
                ])
            } catch {
                call.reject("Kunde inte hämta produkt: \(error.localizedDescription)")
            }
        }
    }

    // MARK: - Köp (anropas bara bakom föräldralåset)

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId") else {
            call.reject("productId saknas")
            return
        }
        Task {
            do {
                let products = try await Product.products(for: [productId])
                guard let product = products.first else {
                    call.reject("Produkten \(productId) hittades inte i App Store.")
                    return
                }
                // TODO(valfritt): appAccountToken om vi någonsin inför konton.
                // Appen har inga konton — köpet knyts till Apple-ID:t.
                let result = try await product.purchase()
                switch result {
                case .success(let verification):
                    switch verification {
                    case .verified(let transaction):
                        // Avsluta transaktionen; beviset (JWS) serververifieras
                        // av appen innan upplåsning. Om verifieringen tillfälligt
                        // misslyckas (offline) hittas köpet igen via
                        // checkEntitlement/restorePurchases.
                        await transaction.finish()
                        call.resolve([
                            "status": "purchased",
                            "proof": self.proofObject(
                                jws: verification.jwsRepresentation,
                                transactionId: String(transaction.id),
                                productId: transaction.productID
                            ),
                        ])
                    case .unverified(_, let error):
                        call.reject("Köpet kunde inte verifieras av StoreKit: \(error.localizedDescription)")
                    }
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                case .pending:
                    // T.ex. Ask to Buy — föräldern godkänner senare.
                    // Transaktionen dyker upp i Transaction.updates /
                    // currentEntitlements; appen kontrollerar vid appstart.
                    call.resolve(["status": "pending"])
                @unknown default:
                    call.reject("Okänt köpresultat")
                }
            } catch {
                call.reject("Köp misslyckades: \(error.localizedDescription)")
            }
        }
    }

    // MARK: - Återställ köp + tyst kontroll

    @objc func restorePurchases(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId") else {
            call.reject("productId saknas")
            return
        }
        Task {
            do {
                // AppStore.sync() kan visa inloggningsdialog — det är
                // förväntat bakom "Återställ köp"-knappen (Apple-krav).
                try await AppStore.sync()
                let proofs = await self.currentProofs(productId: productId)
                call.resolve(["proofs": proofs])
            } catch {
                call.reject("Återställning misslyckades: \(error.localizedDescription)")
            }
        }
    }

    @objc func checkEntitlement(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId") else {
            call.reject("productId saknas")
            return
        }
        Task {
            // Ingen dialog: läser bara befintliga entitlements på kontot.
            let proofs = await self.currentProofs(productId: productId)
            call.resolve(["proofs": proofs])
        }
    }

    /// Alla verifierade, icke-återkallade transaktioner för produkten.
    private func currentProofs(productId: String) async -> [[String: Any]] {
        var proofs: [[String: Any]] = []
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result,
                  transaction.productID == productId,
                  transaction.revocationDate == nil else {
                continue
            }
            proofs.append(proofObject(
                jws: result.jwsRepresentation,
                transactionId: String(transaction.id),
                productId: transaction.productID
            ))
        }
        return proofs
    }

    // MARK: - Acknowledge (Android-begrepp; no-op på iOS)

    @objc func acknowledge(_ call: CAPPluginCall) {
        call.resolve()
    }

    private func proofObject(jws: String, transactionId: String, productId: String) -> [String: Any] {
        return [
            "platform": "ios",
            "productId": productId,
            "proof": jws,
            "transactionId": transactionId,
        ]
    }
}
