// Project documents also contain server credentials. Copy only values in the browser contract.
function fields(source: any, keys: string[]) {
  return Object.fromEntries(keys.filter(key => ['boolean', 'string', 'number'].includes(typeof source?.[key]))
    .map(key => [key, source[key]]));
}

export function publicEventFlags(source: any) {
  return Object.fromEntries(Object.entries(source || {}).filter(([, value]) => typeof value === 'boolean'));
}

export function publicPixelSettings(source: any) {
  const ids = fields(source, ['fbPixelId', 'gaId', 'gtmId', 'tiktokPixelId', 'kwaiPixelId', 'clarityId']);
  return {
    ...Object.fromEntries(Object.entries(ids).filter(([, id]) => /^[a-z0-9_-]+$/i.test(String(id)))),
    enableLdu: source?.enableLdu === true,
    trackingEvents: publicEventFlags(source?.trackingEvents),
  };
}

export function publicCheckoutSettings(source: any) {
  const checkout = source?.checkout;
  return {
    ...publicPixelSettings(source),
    support: fields(source?.support, ['whatsapp', 'email']),
    checkout: {
      ...fields(checkout, ['legalName', 'termsUrl', 'privacyUrl', 'whatsapp', 'whatsappMessage', 'email',
        'termsContent', 'privacyContent', 'floatingWhatsappEnabled', 'browserMetaMatching']),
      pixelEvents: fields(checkout?.pixelEvents, ['viewContent', 'initiateCheckout', 'initiateCheckoutTiming',
        'addPaymentInfo', 'purchase', 'placeAnOrder']),
    },
  };
}

export function publicStudentSettings(source: any) {
  const colors = ['primary', 'secondary', 'background', 'foreground', 'card'];
  return {
    ...publicPixelSettings(source),
    ...fields(source, ['enableCertificates', 'bodyFont', 'vitrineStyle', 'cardSize', 'lockedProductsDisplay',
      'ordering', 'loginLayout', 'loginWelcomeText', 'loginBgUrl']),
    colors: source?.colors ? {
      light: source.colors.light ? fields(source.colors.light, colors) : undefined,
      dark: source.colors.dark ? fields(source.colors.dark, colors) : undefined,
    } : undefined,
    vitrineSectionTitles: fields(source?.vitrineSectionTitles, ['continueWatching', 'myProducts', 'showcase']),
    support: {
      ...fields(source?.support, ['email', 'whatsapp', 'whatsappMessage']),
      faq: Array.isArray(source?.support?.faq) ? source.support.faq.map((item: any) => fields(item, ['question', 'answer'])) : [],
    },
    loginSupport: fields(source?.loginSupport, ['whatsapp', 'whatsappMessage']),
  };
}

export function publicTrackingConfig(source: any) {
  if (!source) return null;
  return {
    pixels: Array.isArray(source.pixels) ? source.pixels.map((pixel: any) => ({
      ...fields(pixel, ['id', 'name', 'type', 'pixelId', 'enabled']),
      events: Array.isArray(pixel?.events) ? pixel.events.filter((e: unknown) => typeof e === 'string') : [],
    })) : [],
    utmConfig: fields(source.utmConfig, ['source', 'medium', 'campaign', 'term', 'content']),
  };
}

const presentationKeys = ['productName', 'productAuthor', 'productDescription', 'productImage', 'price',
  'installments', 'installmentPrice', 'billingType', 'period', 'buttonText', 'primaryColor', 'scarcityColor',
  'showGuarantee', 'guaranteeDays', 'showTestimonials', 'showScarcity', 'scarcityMinutes', 'showSecurityBadges',
  'urgencyText', 'showCouponField', 'enableTwoCards', 'autoAdjustBannerMobile'];

function publicRows(source: unknown, keys: string[]) {
  return Array.isArray(source) ? source.map(item => fields(item, keys)) : undefined;
}

function publicPresentation(source: any) {
  return {
    ...fields(source, presentationKeys),
    includedProducts: publicRows(source?.includedProducts, ['id', 'productId', 'name', 'price', 'originalPrice']),
    banners: publicRows(source?.banners, ['id', 'enabled', 'type', 'text', 'backgroundColor', 'textColor']),
    testimonials: publicRows(source?.testimonials, ['id', 'enabled', 'name', 'role', 'content', 'avatar', 'rating']),
  };
}

export function publicProductCheckout(source: any) {
  if (!source) return undefined;
  return {
    ...publicPresentation(source),
    checkoutSettings: source.checkoutSettings ? publicPresentation(source.checkoutSettings) : undefined,
    paymentSettings: fields(source.paymentSettings, ['gateway', 'enablePix', 'enablePixDiscount', 'enableCreditCard',
      'enableBoleto', 'enableHotmartAccount', 'installments', 'pixDiscount', 'mercadoPagoPublicKey']),
  };
}
