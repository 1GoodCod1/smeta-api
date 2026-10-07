import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { BadRequestException, ConflictException, HttpException, HttpStatus } from '@nestjs/common';
import { calculateDiscountMinor, getCommerceConfig } from '../commerce/commerce-config';
import { CheckoutPersistenceError, PromotionExhaustedError, type LaunchPromotionService, type LaunchPromotionStatus } from '../commerce/launch-promotion.service';

export type PdfExportOffer = {
  mode: 'mock' | 'placeholder';
  status: 'payment_required' | 'coming_soon';
  canExport: boolean;
  pdfPriceMinor: number;
  brandingPriceMinor: number;
  currency: 'MDL';
  fractionDigits: 2;
};

export type CheckoutPricing = {
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  discountPercent: number;
  promoCode: string | null;
  currency: 'MDL';
  fractionDigits: 2;
};

type CheckoutIntent = {
  v: 2;
  kind: 'checkout';
  exp: number;
  checkoutId: string;
  categorySlug: string;
  branded: boolean;
  subtotalMinor: number;
  promoCode: string | null;
};

type ConfirmedPayment = {
  v: 2;
  kind: 'payment';
  exp: number;
  checkoutId: string;
  categorySlug: string;
  branded: boolean;
  pricing: CheckoutPricing;
  nonce: string;
};

function mode(): PdfExportOffer['mode'] {
  if (process.env.PDF_EXPORT_MODE === 'mock') return 'mock';
  if (process.env.PDF_EXPORT_MODE === 'placeholder') return 'placeholder';
  return process.env.NODE_ENV === 'production' ? 'placeholder' : 'mock';
}

function secret(): string {
  const value = process.env.PDF_MOCK_PAYMENT_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === 'production') throw new Error('PDF_MOCK_PAYMENT_SECRET is not configured');
  return 'dev-only-forma-mock-secret-change-me';
}

function subtotalMinor(branded: boolean): number {
  const config = getCommerceConfig();
  return config.pdfPriceMinor + (branded ? config.brandingPriceMinor : 0);
}

function pricingFor(subtotal: number, promotion: LaunchPromotionStatus | null): CheckoutPricing {
  const discountPercent = promotion?.discountPercent ?? 0;
  const discountMinor = promotion ? calculateDiscountMinor(subtotal, discountPercent) : 0;
  const config = getCommerceConfig();
  return {
    subtotalMinor: subtotal,
    discountMinor,
    totalMinor: subtotal - discountMinor,
    discountPercent,
    promoCode: promotion?.code ?? null,
    currency: config.currency,
    fractionDigits: config.fractionDigits,
  };
}

function sign(value: object): string {
  const payload = Buffer.from(JSON.stringify(value)).toString('base64url');
  const signature = createHmac('sha256', secret()).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verify<T>(token: string | undefined): T | null {
  if (!token || token.length > 4096) return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra) return null;
  const expected = createHmac('sha256', secret()).update(payload).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T; }
  catch { return null; }
}

export function getPdfExportOffer(): PdfExportOffer {
  const currentMode = mode();
  const config = getCommerceConfig();
  return {
    mode: currentMode,
    status: currentMode === 'mock' ? 'payment_required' : 'coming_soon',
    canExport: false,
    pdfPriceMinor: config.pdfPriceMinor,
    brandingPriceMinor: config.brandingPriceMinor,
    currency: config.currency,
    fractionDigits: config.fractionDigits,
  };
}

export async function createMockCheckout(
  categorySlug: string,
  branded: boolean,
  locale: 'ru' | 'ro',
  promoCode: string | undefined,
  promotionService: LaunchPromotionService,
) {
  const offer = getPdfExportOffer();
  if (offer.mode !== 'mock') throwPaymentRequired(locale, offer);

  let promotion: LaunchPromotionStatus | null = null;
  const suppliedCode = promoCode?.trim().toUpperCase();
  if (suppliedCode) {
    const status = await promotionService.status();
    if (suppliedCode !== status.code) {
      throw new BadRequestException({ code: 'PROMO_INVALID', message: locale === 'ru' ? 'Промокод недействителен.' : 'Codul promoțional nu este valid.' });
    }
    if (!status.active) {
      throw new ConflictException({ code: 'PROMO_EXHAUSTED', message: locale === 'ru' ? 'Лимит промокода исчерпан.' : 'Limita codului promoțional a fost epuizată.' });
    }
    promotion = status;
  }

  const checkoutId = randomBytes(12).toString('hex');
  const intent: CheckoutIntent = {
    v: 2,
    kind: 'checkout',
    exp: Date.now() + 15 * 60_000,
    checkoutId,
    categorySlug,
    branded,
    subtotalMinor: subtotalMinor(branded),
    promoCode: promotion?.code ?? null,
  };
  const pricing = pricingFor(intent.subtotalMinor, promotion);
  await promotionService.recordCheckout({
    id: checkoutId,
    categorySlug,
    branded,
    subtotalMinor: pricing.subtotalMinor,
    discountMinor: pricing.discountMinor,
    totalMinor: pricing.totalMinor,
    discountPercent: pricing.discountPercent,
    promoCode: pricing.promoCode,
    currency: pricing.currency,
    expiresAt: new Date(intent.exp),
  });
  return {
    status: 'pending' as const,
    checkoutId,
    checkoutToken: sign(intent),
    pricing,
    expiresAt: intent.exp,
  };
}

export async function confirmMockCheckout(
  checkoutToken: string,
  locale: 'ru' | 'ro',
  promotionService: LaunchPromotionService,
) {
  const offer = getPdfExportOffer();
  if (offer.mode !== 'mock') throwPaymentRequired(locale, offer);
  const intent = verify<CheckoutIntent>(checkoutToken);
  if (
    !intent
    || intent.v !== 2
    || intent.kind !== 'checkout'
    || intent.exp < Date.now()
    || !/^[a-f0-9]{24}$/i.test(intent.checkoutId)
    || intent.subtotalMinor !== subtotalMinor(intent.branded)
  ) {
    throw new BadRequestException({ code: 'CHECKOUT_INVALID', message: locale === 'ru' ? 'Checkout недействителен или истёк.' : 'Checkout-ul nu este valid sau a expirat.' });
  }

  let confirmed;
  try {
    confirmed = await promotionService.confirmPayment(intent.checkoutId, `mock:${intent.checkoutId}`);
  } catch (reason: unknown) {
    if (reason instanceof PromotionExhaustedError) {
      throw new ConflictException({ code: 'PROMO_EXHAUSTED', message: locale === 'ru' ? 'Лимит акции уже исчерпан. Создайте checkout без промокода.' : 'Limita promoției a fost epuizată. Creați un checkout fără cod promoțional.' });
    }
    if (reason instanceof CheckoutPersistenceError) {
      throw new BadRequestException({ code: 'CHECKOUT_INVALID', message: locale === 'ru' ? 'Checkout недействителен или истёк.' : 'Checkout-ul nu este valid sau a expirat.' });
    }
    throw reason;
  }
  const pricing: CheckoutPricing = {
    subtotalMinor: confirmed.subtotalMinor,
    discountMinor: confirmed.discountMinor,
    totalMinor: confirmed.totalMinor,
    discountPercent: confirmed.discountPercent,
    promoCode: confirmed.promoCode,
    currency: confirmed.currency as 'MDL',
    fractionDigits: 2,
  };
  const payment: ConfirmedPayment = {
    v: 2,
    kind: 'payment',
    exp: Date.now() + 24 * 60 * 60_000,
    checkoutId: intent.checkoutId,
    categorySlug: intent.categorySlug,
    branded: intent.branded,
    pricing,
    nonce: randomBytes(12).toString('hex'),
  };
  return {
    status: 'paid' as const,
    paymentToken: sign(payment),
    pricing,
    expiresAt: payment.exp,
  };
}

export function assertPdfExportAllowed(
  locale: 'ru' | 'ro',
  paymentToken: string | undefined,
  categorySlug: string,
  branded: boolean,
): void {
  const offer = getPdfExportOffer();
  if (offer.mode !== 'mock') throwPaymentRequired(locale, offer);
  const payment = verify<ConfirmedPayment>(paymentToken);
  if (!payment || payment.v !== 2 || payment.kind !== 'payment' || payment.exp < Date.now()) {
    throwPaymentRequired(locale, offer);
  }
  const expectedSubtotal = subtotalMinor(branded);
  const config = getCommerceConfig();
  const promotional = payment.pricing.promoCode === config.launchPromoCode;
  const expectedPricing = pricingFor(expectedSubtotal, promotional ? {
    code: config.launchPromoCode,
    discountPercent: config.launchPromoDiscount,
    limit: config.launchPromoLimit,
    used: 0,
    remaining: 0,
    active: false,
  } : null);
  if (
    payment.categorySlug !== categorySlug
    || payment.branded !== branded
    || payment.pricing.subtotalMinor !== expectedPricing.subtotalMinor
    || payment.pricing.discountMinor !== expectedPricing.discountMinor
    || payment.pricing.totalMinor !== expectedPricing.totalMinor
    || payment.pricing.discountPercent !== expectedPricing.discountPercent
  ) {
    throwPaymentRequired(locale, offer);
  }
}

function throwPaymentRequired(locale: 'ru' | 'ro', offer: PdfExportOffer): never {
  throw new HttpException({
    statusCode: HttpStatus.PAYMENT_REQUIRED,
    code: 'PDF_PAYMENT_REQUIRED',
    message: locale === 'ru'
      ? 'Сначала подтвердите оплату PDF.'
      : 'Confirmați mai întâi plata PDF-ului.',
    offer,
  }, HttpStatus.PAYMENT_REQUIRED);
}
