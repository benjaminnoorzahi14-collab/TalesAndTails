import { X509Certificate, createPublicKey, verify as cryptoVerify } from 'node:crypto';

/**
 * Verifiering av StoreKit 2-transaktioner (signed transaction JWS).
 *
 * Appen skickar transaktionens JWS (verification.jwsRepresentation).
 * Servern litar inte på innehållet förrän:
 *   1. certifikatkedjan i JWS-headern (x5c) validerats upp till
 *      Apple Root CA - G3 (pin:ad via APPLE_ROOT_CA_PEM),
 *   2. ES256-signaturen verifierats med lövcertifikatets nyckel,
 *   3. payloaden matchar vår bundle id + produkt och inte är återkallad.
 *
 * Det här kräver INGA hemliga Apple-uppgifter — bara bundle id:t.
 * (App Store Server API med .p8-nyckel behövs först för
 * återbetalningsnotiser, se README — TODO(Benjamin-konto).)
 */

export interface AppleTransaction {
  transactionId: string;
  originalTransactionId: string;
  bundleId: string;
  productId: string;
  purchaseDate: number;
  revocationDate?: number;
  environment: string; // "Production" | "Sandbox"
  type: string; // "Non-Consumable"
}

export interface AppleVerifyConfig {
  bundleId: string;
  productId: string;
  /** PEM för Apple Root CA - G3. Hämta från apple.com/certificateauthority. */
  rootCaPem: string;
  /** Tillåtna miljöer. Produktion: ["Production"]. Test: lägg till "Sandbox". */
  allowedEnvironments: string[];
}

function base64UrlDecode(segment: string): Buffer {
  return Buffer.from(segment, 'base64url');
}

/** Ren payloadkontroll — separat för att kunna enhetstestas. */
export function evaluateAppleTransaction(
  tx: AppleTransaction,
  config: Pick<AppleVerifyConfig, 'bundleId' | 'productId' | 'allowedEnvironments'>,
): { entitled: boolean; reason?: string } {
  if (tx.bundleId !== config.bundleId) {
    return { entitled: false, reason: 'bundleId matchar inte' };
  }
  if (tx.productId !== config.productId) {
    return { entitled: false, reason: 'productId matchar inte' };
  }
  if (!config.allowedEnvironments.includes(tx.environment)) {
    return { entitled: false, reason: `miljön ${tx.environment} tillåts inte` };
  }
  if (tx.revocationDate) {
    return { entitled: false, reason: 'köpet är återkallat/återbetalt' };
  }
  return { entitled: true };
}

export function verifyAppleJws(
  jws: string,
  config: AppleVerifyConfig,
): { entitled: boolean; transaction?: AppleTransaction; reason?: string } {
  const parts = jws.split('.');
  if (parts.length !== 3) {
    return { entitled: false, reason: 'inte en JWS' };
  }
  const [headerSegment, payloadSegment, signatureSegment] = parts;

  let header: { alg?: string; x5c?: string[] };
  try {
    header = JSON.parse(base64UrlDecode(headerSegment).toString('utf8'));
  } catch {
    return { entitled: false, reason: 'ogiltig JWS-header' };
  }
  if (header.alg !== 'ES256' || !header.x5c || header.x5c.length < 2) {
    return { entitled: false, reason: 'saknar ES256/x5c i headern' };
  }

  // 1. Certifikatkedja: löv -> mellanled -> Apple Root CA - G3 (pin:ad).
  let chain: X509Certificate[];
  try {
    chain = header.x5c.map(
      (der) => new X509Certificate(Buffer.from(der, 'base64')),
    );
  } catch {
    return { entitled: false, reason: 'ogiltiga certifikat i x5c' };
  }
  const root = new X509Certificate(config.rootCaPem);
  const now = new Date();
  for (let i = 0; i < chain.length; i++) {
    const cert = chain[i];
    if (now < new Date(cert.validFrom) || now > new Date(cert.validTo)) {
      return { entitled: false, reason: 'certifikat utanför giltighetstid' };
    }
    const issuer = i + 1 < chain.length ? chain[i + 1] : root;
    if (!cert.verify(issuer.publicKey)) {
      return { entitled: false, reason: 'certifikatkedjan håller inte' };
    }
  }
  // Sista certet i kedjan måste vara utfärdat av den pin:ade Apple-roten
  // (kontrollerat ovan) — och om roten själv skickas med ska den vara
  // exakt den pin:ade, inte bara någon Apple-liknande rot.
  const last = chain[chain.length - 1];
  if (last.subject === last.issuer && !last.raw.equals(root.raw)) {
    return { entitled: false, reason: 'roten är inte Apple Root CA - G3' };
  }
  // TODO(härdning): kontrollera även Apples OID:er på löv/mellanled
  // (1.2.840.113635.100.6.11.1 resp. .100.6.2.1) när en ASN.1-parser
  // ändå tas in; kedja + pin:ad rot + signatur räcker för lansering.

  // 2. Signatur med lövcertifikatets publika nyckel (ES256, raw r||s).
  const signingInput = Buffer.from(`${headerSegment}.${payloadSegment}`);
  const signature = base64UrlDecode(signatureSegment);
  const leafKey = createPublicKey(chain[0].publicKey.export({
    type: 'spki',
    format: 'pem',
  }) as string);
  const signatureOk = cryptoVerify(
    'sha256',
    signingInput,
    { key: leafKey, dsaEncoding: 'ieee-p1363' },
    signature,
  );
  if (!signatureOk) {
    return { entitled: false, reason: 'signaturen håller inte' };
  }

  // 3. Payload.
  let tx: AppleTransaction;
  try {
    tx = JSON.parse(base64UrlDecode(payloadSegment).toString('utf8'));
  } catch {
    return { entitled: false, reason: 'ogiltig payload' };
  }
  const verdict = evaluateAppleTransaction(tx, config);
  return { ...verdict, transaction: tx };
}
