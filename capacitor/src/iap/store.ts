import { Capacitor } from '@capacitor/core';
import { TalesIAP, PRODUCT_ID } from '../../plugins/tales-iap/src/index.js';
import type { ProductInfo, PurchaseProof } from '../../plugins/tales-iap/src/definitions.js';
import {
  clearEntitlement,
  loadCachedEntitlement,
  saveVerifiedEntitlement,
  type CachedEntitlement,
} from './entitlement.js';

/**
 * Köpflöde för Tales & Tails: ett engångsköp, 99 kr, non-consumable.
 *
 * Flöde (köp och återställning):
 *   butik (StoreKit 2 / Play Billing) -> kvittobevis
 *   -> POST till verifieringsservern (../../server/)
 *   -> servern kontrollerar mot Apple/Google
 *   -> först då sätts entitlement på enheten
 *   -> Android: acknowledge efter verifiering
 *
 * TODO(Benjamin-konton): VERIFY_URL ska peka på den driftsatta
 * serverfunktionen. Den kräver i sin tur Apple-/Google-uppgifter
 * (se server/.env.example). Tills den finns kan inget köp slutföras —
 * det är avsiktligt; hellre låst än felaktigt upplåst.
 */
const VERIFY_URL = 'https://TODO-verify.talesandtails.example/verify';

export type BuyOutcome =
  | { status: 'unlocked'; entitlement: CachedEntitlement }
  | { status: 'cancelled' }
  | { status: 'pending' }
  | { status: 'error'; message: string };

export type RestoreOutcome =
  | { status: 'unlocked'; entitlement: CachedEntitlement }
  | { status: 'nothing-to-restore' }
  | { status: 'error'; message: string };

interface VerifyResponse {
  entitled: boolean;
  productId: string;
  platform: 'ios' | 'android';
  transactionId: string;
  verifiedAt: string;
  reason?: string;
}

async function verifyOnServer(proof: PurchaseProof): Promise<VerifyResponse> {
  const response = await fetch(VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(proof),
  });
  if (!response.ok) {
    throw new Error(`Verifieringsservern svarade ${response.status}`);
  }
  return (await response.json()) as VerifyResponse;
}

/** Verifiera ett bevis och, om det håller, sätt entitlement. */
async function unlockFromProof(
  proof: PurchaseProof,
): Promise<CachedEntitlement | null> {
  const verdict = await verifyOnServer(proof);
  if (!verdict.entitled || verdict.productId !== PRODUCT_ID) {
    return null;
  }
  const entitlement: CachedEntitlement = {
    unlocked: true,
    productId: verdict.productId,
    platform: verdict.platform,
    transactionId: verdict.transactionId,
    verifiedAt: verdict.verifiedAt,
  };
  await saveVerifiedEntitlement(entitlement);
  if (proof.platform === 'android') {
    // Efter verifiering — annars återbetalar Google efter 3 dagar.
    await TalesIAP.acknowledge({ purchaseToken: proof.proof });
  }
  return entitlement;
}

export async function getProductInfo(): Promise<ProductInfo> {
  return TalesIAP.getProduct({ productId: PRODUCT_ID });
}

/**
 * Köp. Anropas ENDAST bakom föräldralåset (Kids Category / Families-krav).
 * Priset som visas i UI:t ska komma från getProductInfo().priceDisplay,
 * aldrig hårdkodas.
 */
export async function buyUnlockAll(): Promise<BuyOutcome> {
  try {
    const result = await TalesIAP.purchase({ productId: PRODUCT_ID });
    if (result.status === 'cancelled') return { status: 'cancelled' };
    if (result.status === 'pending') return { status: 'pending' };
    const entitlement = await unlockFromProof(result.proof);
    if (!entitlement) {
      return {
        status: 'error',
        message:
          'Köpet kunde inte verifieras. Inga pengar dras två gånger — prova Återställ köp, eller kontakta support.',
      };
    }
    return { status: 'unlocked', entitlement };
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Köpet misslyckades.',
    };
  }
}

/**
 * Återställ köp — knappen på köpsidan (bakom föräldralås).
 * Krävs av Apple. Fungerar på ny telefon med samma Apple-/Google-konto;
 * appen har inga egna konton.
 */
export async function restorePurchases(): Promise<RestoreOutcome> {
  try {
    const { proofs } = await TalesIAP.restorePurchases({
      productId: PRODUCT_ID,
    });
    for (const proof of proofs) {
      const entitlement = await unlockFromProof(proof);
      if (entitlement) return { status: 'unlocked', entitlement };
    }
    return { status: 'nothing-to-restore' };
  } catch (error) {
    return {
      status: 'error',
      message:
        error instanceof Error ? error.message : 'Återställningen misslyckades.',
    };
  }
}

/**
 * Vid appstart: använd cachen direkt (offline-vänligt), omverifiera
 * tyst mot butik + server när nät finns. Om butiken inte längre ser
 * något köp (återbetalning/återkallelse) rensas cachen.
 * Returnerar entitlement att använda i UI:t.
 */
export async function refreshEntitlementOnLaunch(): Promise<CachedEntitlement | null> {
  const cached = await loadCachedEntitlement();
  if (!Capacitor.isNativePlatform()) return cached;
  try {
    const { proofs } = await TalesIAP.checkEntitlement({
      productId: PRODUCT_ID,
    });
    if (proofs.length === 0) {
      if (cached) await clearEntitlement();
      return null;
    }
    for (const proof of proofs) {
      const entitlement = await unlockFromProof(proof);
      if (entitlement) return entitlement;
    }
    // Bevis finns men servern sa nej (t.ex. återkallat).
    await clearEntitlement();
    return null;
  } catch {
    // Offline eller butiken otillgänglig: behåll serververifierad cache.
    return cached;
  }
}
