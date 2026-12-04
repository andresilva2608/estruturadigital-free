import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decryptSecret } from './encryption';
import { publicCheckoutSettings, publicProductCheckout, publicStudentSettings, publicTrackingConfig } from './public-project-settings';
import { adminProject, storeMetaToken } from './project-meta-token';
import { hashData, mapEventToMeta, metaBrowserId, metaMatchData, metaSourceUrl } from '../services/meta-capi';

test('checkout and student settings only share browser fields', () => {
  const settings = {
    fbPixelId: '123456',
    fbAccessToken: 'credencial-de-teste',
    support: { email: 'suporte@example.invalid', fakeKey: 'oculta' },
    colors: { light: { primary: '#ffffff', key: 'oculta' } },
    checkout: { termsContent: 'Termos de exemplo', browserMetaMatching: true, pixelEvents: { purchase: false, password: 'oculta' } },
    trackingEvents: { PageView: true, token: 'oculta' },
  };
  assert.equal(publicCheckoutSettings(settings).fbPixelId, '123456');
  assert.equal(publicCheckoutSettings(settings).checkout.browserMetaMatching, true);
  assert.equal(publicCheckoutSettings(settings).checkout.pixelEvents.purchase, false);
  assert.deepEqual(publicStudentSettings(settings).colors?.light, { primary: '#ffffff' });
  assert.doesNotMatch(JSON.stringify([publicCheckoutSettings(settings), publicStudentSettings(settings)]), /credencial-de-teste|oculta/);
  assert.deepEqual(publicTrackingConfig({ pixels: [{ type: 'facebook', pixelId: '123456', token: 'oculta' }] })?.pixels[0], {
    type: 'facebook', pixelId: '123456', events: [],
  });
});

test('public product presentation keeps payment controls and omits private credentials', () => {
  const value = publicProductCheckout({
    checkoutSettings: { productName: 'Produto de exemplo' },
    paymentSettings: { enablePix: true, mercadoPagoAccessToken: 'oculta', stripeSecretKey: 'oculta' },
    orderBumps: [{ id: 'extra', name: 'Oferta adicional', price: 12, token: 'oculta' }],
    apiKey: 'oculta',
  });
  assert.equal(value?.checkoutSettings?.productName, 'Produto de exemplo');
  assert.equal(value?.paymentSettings.enablePix, true);
  assert.doesNotMatch(JSON.stringify(value), /oculta/);
  assert.equal(value && 'orderBumps' in value, false);
});

test('saving project settings migrates a legacy token and masks responses', () => {
  const previous = process.env.PAYMENTS_ENCRYPTION_KEY;
  process.env.PAYMENTS_ENCRYPTION_KEY = '22'.repeat(32);
  try {
    const settings = storeMetaToken({ fbAccessToken: 'token-legado' });
    assert.match(String(settings.fbAccessToken), /^enc:/);
    assert.equal(decryptSecret(String(settings.fbAccessToken)), 'token-legado');
    const project = adminProject({ settings });
    assert.equal(project.settings.fbAccessToken, '••••••••');
    assert.equal(storeMetaToken(project.settings, String(settings.fbAccessToken)).fbAccessToken, settings.fbAccessToken);
    assert.equal(storeMetaToken({ fbAccessToken: '' }, String(settings.fbAccessToken)).fbAccessToken, '');
  } finally {
    if (previous === undefined) delete process.env.PAYMENTS_ENCRYPTION_KEY;
    else process.env.PAYMENTS_ENCRYPTION_KEY = previous;
  }
});

test('Meta receives normalized hashes and only the public part of the source URL', () => {
  assert.deepEqual(metaMatchData({ email: ' TESTE@EXAMPLE.INVALID ', phone: '(11) 91234-5678', name: 'Maria de Souza', customerId: 'comprador-exemplo' }), {
    em: hashData('teste@example.invalid'),
    ph: hashData('5511912345678'),
    fn: hashData('maria'),
    ln: hashData('souza'),
    external_id: hashData('comprador-exemplo'),
  });
  assert.equal(metaMatchData({ phone: '0000' }).ph, undefined);
  assert.equal(metaBrowserId('fb.1.1730000000000.click-de-teste'), 'fb.1.1730000000000.click-de-teste');
  assert.equal(metaBrowserId('click-de-teste'), undefined);
  assert.equal(metaSourceUrl('https://checkout.example.invalid/checkout/exemplo?email=teste#token=privado'), 'https://checkout.example.invalid/checkout/exemplo');
  assert.equal(metaSourceUrl('https://app.example.invalid/m/link-privado'), 'https://app.example.invalid/');
  assert.equal(mapEventToMeta('checkout_interaction'), 'InitiateCheckout');
  assert.equal(mapEventToMeta('add_payment_info'), 'AddPaymentInfo');
});


test('checkout matching accepts four valid hashes and the configured store origin', async () => {
  const { checkoutContactHashes } = await import('./project-capi');
  const { checkoutOriginAllowed } = await import('./checkout-meta-origin');
  const hash = 'a'.repeat(64);
  assert.deepEqual(checkoutContactHashes({ em: hash, ph: '1234', fn: 'Cliente', cpf: hash, external_id: hash }), { em: hash });
  const project = { payDomain: 'pay.example.invalid' };
  assert.equal(checkoutOriginAllowed('https://pay.example.invalid', project), true);
  assert.equal(checkoutOriginAllowed('https://other.example.invalid', project), false);
  assert.equal(checkoutOriginAllowed(undefined, project), false);
});

test('checkout origin list normalizes project domains and rejects insecure external hosts', async () => {
  const { checkoutOriginAllowed, projectCheckoutOrigins } = await import('./checkout-meta-origin');
  const project = { payDomain: ' PAY.EXAMPLE.INVALID ', appDomain: 'https://app.example.invalid/path',
    domain: 'http://insecure.example.invalid' };
  assert.ok(projectCheckoutOrigins(project).includes('https://pay.example.invalid'));
  assert.ok(projectCheckoutOrigins(project).includes('https://app.example.invalid'));
  assert.equal(checkoutOriginAllowed('http://insecure.example.invalid', project), false);
  assert.equal(checkoutOriginAllowed('https://pay.example.invalid', undefined), false);
});
