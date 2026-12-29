/**
 * TalesIAP — eget Capacitor-plugin mot StoreKit 2 (iOS) och
 * Play Billing Library (Android).
 *
 * En enda produkt: non-consumable engångsköp `tales_unlock_all` (99 kr).
 * 45 sagor är gratis utan köp; köpet låser upp resten (450 totalt).
 *
 * VIKTIGT: Det finns medvetet INGEN testupplåsning, ingen lokal flagga
 * och ingen "dev-mode" i det här pluginet. Upplåsning sker bara efter
 * att servern verifierat kvittot (se ../../server/).
 */

export const PRODUCT_ID = 'tales_unlock_all' as const;

export interface ProductInfo {
  productId: string;
  /** Lokaliserat pris från butiken, t.ex. "99,00 kr". Visa alltid detta. */
  priceDisplay: string;
  title: string;
  description: string;
}

export interface PurchaseProof {
  platform: 'ios' | 'android';
  productId: string;
  /**
   * iOS: StoreKit 2-transaktionens JWS (signed transaction).
   * Android: Play Billing purchaseToken.
   * Skickas till servern för verifiering — lita aldrig på det lokalt.
   */
  proof: string;
  /** iOS: transactionId. Android: orderId. För logg/support. */
  transactionId: string;
}

export type PurchaseResult =
  | { status: 'purchased'; proof: PurchaseProof }
  | { status: 'cancelled' }
  | { status: 'pending' }; // t.ex. Ask to Buy / fördröjd betalning

export interface TalesIAPPlugin {
  /** Hämta produktinfo + lokaliserat pris från butiken. */
  getProduct(options: { productId: string }): Promise<ProductInfo>;

  /**
   * Starta köpflödet. Anropas ENDAST bakom föräldralåset.
   * Returnerar kvittobevis som måste serververifieras innan upplåsning.
   */
  purchase(options: { productId: string }): Promise<PurchaseResult>;

  /**
   * Återställ köp (krävs av Apple; knapp finns på köpsidan).
   * iOS: AppStore.sync() + Transaction.currentEntitlements.
   * Android: queryPurchasesAsync(INAPP).
   * Returnerar alla bevis för produkten (tom lista = inget köp hittades).
   */
  restorePurchases(options: { productId: string }): Promise<{ proofs: PurchaseProof[] }>;

  /**
   * Tyst kontroll vid appstart: finns ett befintligt köp på kontot?
   * Samma källa som restore men utan inloggningsdialog på iOS
   * (currentEntitlements triggar ingen prompt; AppStore.sync() gör det).
   */
  checkEntitlement(options: { productId: string }): Promise<{ proofs: PurchaseProof[] }>;

  /**
   * Android: bekräfta köpet (acknowledge) EFTER lyckad serververifiering.
   * Obekräftade köp återbetalas automatiskt av Google efter 3 dagar.
   * iOS: no-op (transaktionen avslutas i purchase()).
   */
  acknowledge(options: { purchaseToken: string }): Promise<void>;
}
