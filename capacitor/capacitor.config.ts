import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Tales & Tails — Capacitor-konfiguration.
 *
 * TODO(Benjamin-konton): appId (bundle id / package name) måste vara EXAKT
 * samma som registreras i App Store Connect respektive Play Console.
 * Värdet nedan är ett förslag — bekräfta innan app-posterna skapas, för
 * det går inte att ändra efteråt.
 */
const config: CapacitorConfig = {
  appId: 'com.benjaminnoorzahi.talesandtails', // TODO: bekräfta med Benjamin
  appName: 'Tales & Tails',
  // TODO: peka mot webbappens byggda dist-mapp när React-koden kopplas in.
  // Demon (artefakten barn-app-demo) rörs INTE av det här projektet.
  webDir: 'www',
  ios: {
    // Ljud ska kunna spelas även när telefonen är på ljudlöst? Nej —
    // barnapp: respektera ljudlös-knappen (standardbeteende).
    contentInset: 'automatic',
  },
  android: {
    // Inga externa länkar i barnläget; allt externt bakom föräldralås.
    allowMixedContent: false,
  },
  plugins: {
    // Inga analys-/annonsplugins. Appen samlar ingen data (se
    // integritetspolicyn i ../paketering-status.md).
  },
};

export default config;
