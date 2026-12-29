import type {
  ProductInfo,
  PurchaseResult,
  TalesIAPPlugin,
} from './definitions.js';

/**
 * Webbimplementation: köp finns bara i iOS-/Android-appen.
 *
 * Den här klassen får ALDRIG låsa upp något. Demons testupplåsning
 * (mattespärr + lokal flagga) följer inte med till paketeringen —
 * på webben är de 45 gratissagorna det som finns.
 */
export class TalesIAPWeb implements TalesIAPPlugin {
  private unavailable(): Error {
    return new Error(
      'Köp är bara tillgängliga i appen från App Store / Google Play.',
    );
  }

  async getProduct(): Promise<ProductInfo> {
    throw this.unavailable();
  }

  async purchase(): Promise<PurchaseResult> {
    throw this.unavailable();
  }

  async restorePurchases(): Promise<{ proofs: [] }> {
    return { proofs: [] };
  }

  async checkEntitlement(): Promise<{ proofs: [] }> {
    return { proofs: [] };
  }

  async acknowledge(): Promise<void> {
    throw this.unavailable();
  }
}
