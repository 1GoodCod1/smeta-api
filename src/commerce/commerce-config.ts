export type CommerceConfig = {
  currency: 'MDL';
  fractionDigits: 2;
  pdfPriceMinor: number;
  brandingPriceMinor: number;
  launchPromoCode: string;
  launchPromoDiscount: number;
  launchPromoLimit: number;
};

function readInteger(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

export function getCommerceConfig(): CommerceConfig {
  return {
    currency: 'MDL',
    fractionDigits: 2,
    pdfPriceMinor: readInteger('PDF_EXPORT_PRICE_MINOR', 14_900, 1, 10_000_000),
    brandingPriceMinor: readInteger('PDF_BRANDING_PRICE_MINOR', 4_900, 0, 10_000_000),
    launchPromoCode: String(process.env.LAUNCH_PROMO_CODE ?? 'START30').trim().toUpperCase(),
    launchPromoDiscount: readInteger('LAUNCH_PROMO_DISCOUNT', 30, 1, 99),
    launchPromoLimit: readInteger('LAUNCH_PROMO_LIMIT', 200, 1, 1_000_000),
  };
}

export function calculateDiscountMinor(subtotalMinor: number, discountPercent: number): number {
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0) throw new Error('Invalid subtotal');
  if (!Number.isSafeInteger(discountPercent) || discountPercent < 0 || discountPercent > 100) throw new Error('Invalid discount');
  return Number((BigInt(subtotalMinor) * BigInt(discountPercent) + 50n) / 100n);
}
