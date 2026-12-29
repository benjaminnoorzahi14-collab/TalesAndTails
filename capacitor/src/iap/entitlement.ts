import { Preferences } from '@capacitor/preferences';

/**
 * Entitlement-cache på enheten.
 *
 * Det här är en CACHE av ett serververifierat köp — aldrig en källa till
 * upplåsning i sig. Enda sättet att skriva `unlocked: true` är
 * `saveVerifiedEntitlement()`, som bara anropas efter att servern
 * verifierat Apple/Google-kvittot (se store.ts).
 *
 * Demons testupplåsning (mattespärr + lokal flagga) finns inte här och
 * får inte läggas till. Föräldralåset (mattespärren) skyddar köpknappen,
 * den låser aldrig upp sagor.
 *
 * Offline: ett barn på flyget ska kunna lyssna. Därför gäller en
 * serververifierad cache offline, och den omverifieras mot butiken +
 * servern vid appstart när nät finns. Återkallade/återbetalda köp
 * upptäcks då och cachen rensas.
 */

const KEY = 'tales_entitlement_v1';

export interface CachedEntitlement {
  unlocked: boolean;
  productId: string;
  platform: 'ios' | 'android';
  transactionId: string;
  /** ISO-tid då servern verifierade kvittot. */
  verifiedAt: string;
}

export async function loadCachedEntitlement(): Promise<CachedEntitlement | null> {
  const { value } = await Preferences.get({ key: KEY });
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as CachedEntitlement;
    return parsed.unlocked ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveVerifiedEntitlement(
  entitlement: CachedEntitlement,
): Promise<void> {
  await Preferences.set({ key: KEY, value: JSON.stringify(entitlement) });
}

export async function clearEntitlement(): Promise<void> {
  await Preferences.remove({ key: KEY });
}

/** 45 sagor (5 per djur) är alltid gratis; resten kräver entitlement. */
export const FREE_STORIES_PER_ANIMAL = 5;

export function isStoryUnlocked(
  storyIndexWithinAnimal: number,
  entitlement: CachedEntitlement | null,
): boolean {
  if (storyIndexWithinAnimal < FREE_STORIES_PER_ANIMAL) return true;
  return entitlement?.unlocked === true;
}
