import { createSign } from 'node:crypto';

/**
 * Verifiering av Google Play-köp via Play Developer API:
 *   GET /androidpublisher/v3/applications/{package}/purchases/products/
 *       {productId}/tokens/{purchaseToken}
 *
 * TODO(Benjamin-konto / Play Console + Google Cloud):
 *  1. Skapa ett service account i Google Cloud-projektet som är länkat
 *     till Play Console, ladda ner JSON-nyckeln.
 *  2. Ge service accountet behörighet i Play Console
 *     (Users and permissions > Invite, roll med "View financial data"
 *     / orders-behörighet för appen). Utan detta svarar API:t 403.
 *  3. Lägg JSON-nyckeln base64-kodad i miljövariabeln
 *     GOOGLE_SERVICE_ACCOUNT_JSON_B64 på servern — ALDRIG i appen/repot.
 *
 * Tills dess kan Android-köp inte serververifieras (avsiktligt låst).
 */

export interface GooglePurchase {
  /** 0 = köpt, 1 = avbrutet/återbetalt, 2 = väntande. */
  purchaseState: number;
  /** 0 = ej bekräftat, 1 = bekräftat. */
  acknowledgementState: number;
  orderId?: string;
  productId?: string;
  purchaseTimeMillis?: string;
}

export interface GoogleVerifyConfig {
  packageName: string;
  productId: string;
  serviceAccount: { client_email: string; private_key: string };
}

/** Ren tillståndskontroll — separat för att kunna enhetstestas. */
export function evaluateGooglePurchase(purchase: GooglePurchase): {
  entitled: boolean;
  reason?: string;
} {
  if (purchase.purchaseState === 2) {
    return { entitled: false, reason: 'köpet väntar på betalning' };
  }
  if (purchase.purchaseState !== 0) {
    return { entitled: false, reason: 'köpet är avbrutet/återbetalt' };
  }
  return { entitled: true };
}

function base64Url(data: Buffer | string): string {
  return Buffer.from(data).toString('base64url');
}

async function fetchAccessToken(
  serviceAccount: GoogleVerifyConfig['serviceAccount'],
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64Url(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const signature = base64Url(signer.sign(serviceAccount.private_key));
  const assertion = `${header}.${claims}.${signature}`;

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!response.ok) {
    throw new Error(`Google OAuth svarade ${response.status}`);
  }
  const json = (await response.json()) as { access_token: string };
  return json.access_token;
}

export async function verifyGooglePurchase(
  purchaseToken: string,
  config: GoogleVerifyConfig,
): Promise<{
  entitled: boolean;
  orderId?: string;
  reason?: string;
}> {
  const accessToken = await fetchAccessToken(config.serviceAccount);
  const base =
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
    `${encodeURIComponent(config.packageName)}/purchases/products/` +
    `${encodeURIComponent(config.productId)}/tokens/` +
    `${encodeURIComponent(purchaseToken)}`;

  const response = await fetch(base, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    // 404/410 = token okänd/förbrukad; 403 = service account saknar roll.
    return { entitled: false, reason: `Play API svarade ${response.status}` };
  }
  const purchase = (await response.json()) as GooglePurchase;
  const verdict = evaluateGooglePurchase(purchase);
  if (!verdict.entitled) return verdict;

  // Bekräfta server-side också (klienten gör det efter verifiering;
  // dubbelt är ofarligt, obekräftat = automatisk återbetalning dag 3).
  if (purchase.acknowledgementState === 0) {
    await fetch(`${base}:acknowledge`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    }).catch(() => undefined);
  }

  return { entitled: true, orderId: purchase.orderId };
}
