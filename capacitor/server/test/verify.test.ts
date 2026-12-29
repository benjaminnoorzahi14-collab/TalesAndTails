import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAppleTransaction, verifyAppleJws } from '../src/apple.ts';
import { evaluateGooglePurchase } from '../src/google.ts';

const appleConfig = {
  bundleId: 'com.benjaminnoorzahi.talesandtails',
  productId: 'tales_unlock_all',
  allowedEnvironments: ['Production'],
};

const goodTx = {
  transactionId: '2000000000000001',
  originalTransactionId: '2000000000000001',
  bundleId: 'com.benjaminnoorzahi.talesandtails',
  productId: 'tales_unlock_all',
  purchaseDate: 1766707200000,
  environment: 'Production',
  type: 'Non-Consumable',
};

test('Apple: korrekt transaktion ger entitlement', () => {
  assert.equal(evaluateAppleTransaction(goodTx, appleConfig).entitled, true);
});

test('Apple: fel bundle/produkt/miljö/återkallad nekas', () => {
  assert.equal(
    evaluateAppleTransaction({ ...goodTx, bundleId: 'com.annan.app' }, appleConfig).entitled,
    false,
  );
  assert.equal(
    evaluateAppleTransaction({ ...goodTx, productId: 'annan_produkt' }, appleConfig).entitled,
    false,
  );
  assert.equal(
    evaluateAppleTransaction({ ...goodTx, environment: 'Sandbox' }, appleConfig).entitled,
    false,
  );
  assert.equal(
    evaluateAppleTransaction({ ...goodTx, revocationDate: 1766707300000 }, appleConfig).entitled,
    false,
  );
});

test('Apple: påhittad JWS nekas (ingen testupplåsning)', () => {
  const fake =
    Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url') +
    '.' +
    Buffer.from(JSON.stringify(goodTx)).toString('base64url') +
    '.';
  const result = verifyAppleJws(fake, {
    ...appleConfig,
    rootCaPem: '-----BEGIN CERTIFICATE-----\nTODO\n-----END CERTIFICATE-----',
  });
  assert.equal(result.entitled, false);
  assert.equal(verifyAppleJws('inte-en-jws', { ...appleConfig, rootCaPem: '' }).entitled, false);
});

test('Google: bara purchaseState 0 ger entitlement', () => {
  assert.equal(
    evaluateGooglePurchase({ purchaseState: 0, acknowledgementState: 1 }).entitled,
    true,
  );
  assert.equal(
    evaluateGooglePurchase({ purchaseState: 1, acknowledgementState: 1 }).entitled,
    false,
  );
  assert.equal(
    evaluateGooglePurchase({ purchaseState: 2, acknowledgementState: 0 }).entitled,
    false,
  );
});
