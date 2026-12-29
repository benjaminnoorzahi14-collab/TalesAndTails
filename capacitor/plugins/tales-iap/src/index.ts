import { registerPlugin } from '@capacitor/core';
import type { TalesIAPPlugin } from './definitions.js';

export * from './definitions.js';

const TalesIAP = registerPlugin<TalesIAPPlugin>('TalesIAP', {
  web: () => import('./web.js').then((m) => new m.TalesIAPWeb()),
});

export { TalesIAP };
