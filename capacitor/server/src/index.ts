import { createServer } from 'node:http';
import { verifyAppleJws } from './apple.ts';
import { verifyGooglePurchase } from './google.ts';

/**
 * Tales & Tails — kvittoverifiering som liten serverfunktion.
 *
 * POST /verify  { platform, productId, proof, transactionId }
 *   -> { entitled, productId, platform, transactionId, verifiedAt, reason? }
 *
 * Design: tillståndslös. Appen har inga konton; butikskontot
 * (Apple-ID/Google-konto) är sanningskällan och "Återställ köp"
 * verifierar om mot butiken. Serverns jobb är bara att se till att
 * ingen kan låsa upp med en påhittad lokal flagga — testupplåsningen
 * från demon finns inte i paketeringen.
 *
 * Driftsätt var som helst som kör Node 20+ (Cloud Run, Fly, en liten
 * VPS, serverless med samma handler). Sätt VERIFY_URL i
 * ../../src/iap/store.ts till den publika https-adressen.
 *
 * Logga ALDRIG proof/purchaseToken i klartext.
 */

const PRODUCT_ID = process.env.PRODUCT_ID ?? 'tales_unlock_all';
// TODO(Benjamin-konto): samma bundle id / package name som i
// capacitor.config.ts och butiksposterna.
const BUNDLE_ID = process.env.APPLE_BUNDLE_ID ?? 'com.benjaminnoorzahi.talesandtails';
const PACKAGE_NAME = process.env.GOOGLE_PACKAGE_NAME ?? 'com.benjaminnoorzahi.talesandtails';

interface VerifyRequest {
  platform: 'ios' | 'android';
  productId: string;
  proof: string;
  transactionId?: string;
}

export async function verify(request: VerifyRequest): Promise<{
  entitled: boolean;
  productId: string;
  platform: 'ios' | 'android';
  transactionId: string;
  verifiedAt: string;
  reason?: string;
}> {
  const base = {
    productId: PRODUCT_ID,
    platform: request.platform,
    verifiedAt: new Date().toISOString(),
  };
  if (request.productId !== PRODUCT_ID || !request.proof) {
    return { ...base, entitled: false, transactionId: '', reason: 'okänd produkt' };
  }

  if (request.platform === 'ios') {
    const rootCaPem = process.env.APPLE_ROOT_CA_PEM;
    if (!rootCaPem) {
      // TODO: lägg Apple Root CA - G3 (PEM) i miljön.
      // https://www.apple.com/certificateauthority/AppleRootCA-G3.cer
      return { ...base, entitled: false, transactionId: '', reason: 'server saknar Apple Root CA' };
    }
    const result = verifyAppleJws(request.proof, {
      bundleId: BUNDLE_ID,
      productId: PRODUCT_ID,
      rootCaPem,
      allowedEnvironments: (process.env.APPLE_ENVIRONMENTS ?? 'Production').split(','),
    });
    return {
      ...base,
      entitled: result.entitled,
      transactionId: result.transaction?.transactionId ?? '',
      reason: result.reason,
    };
  }

  const serviceAccountB64 = process.env.GOOGLE_SERVICE_ACCOUNT_JSON_B64;
  if (!serviceAccountB64) {
    // TODO(Benjamin-konto): service account från Play Console/Google Cloud.
    return { ...base, entitled: false, transactionId: '', reason: 'server saknar Google service account' };
  }
  const serviceAccount = JSON.parse(
    Buffer.from(serviceAccountB64, 'base64').toString('utf8'),
  ) as { client_email: string; private_key: string };
  const result = await verifyGooglePurchase(request.proof, {
    packageName: PACKAGE_NAME,
    productId: PRODUCT_ID,
    serviceAccount,
  });
  return {
    ...base,
    entitled: result.entitled,
    transactionId: result.orderId ?? '',
    reason: result.reason,
  };
}

// Enkel HTTP-server för lokal körning/driftsättning utan ramverk.
// TODO(drift): sätt bakom https (reverse proxy/plattform), lägg till
// rate limiting per IP. Ingen CORS behövs — anroparen är native-appen.
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 8787);
  createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/verify') {
      res.writeHead(404).end();
      return;
    }
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk;
      if (body.length > 64_000) req.destroy(); // JWS är några KB
    });
    req.on('end', () => {
      void (async () => {
        try {
          const request = JSON.parse(body) as VerifyRequest;
          const verdict = await verify(request);
          res
            .writeHead(200, { 'Content-Type': 'application/json' })
            .end(JSON.stringify(verdict));
        } catch {
          res
            .writeHead(400, { 'Content-Type': 'application/json' })
            .end(JSON.stringify({ entitled: false, reason: 'ogiltig förfrågan' }));
        }
      })();
    });
  }).listen(port, () => {
    console.log(`Tales & Tails verify-server på port ${port}`);
  });
}
