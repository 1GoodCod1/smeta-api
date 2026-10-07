import { BadRequestException } from '@nestjs/common';
import { PaymentCheckoutStatus } from '@prisma/client';
import { calculateDiscountMinor } from '../commerce/commerce-config';
import { LaunchPromotionService } from '../commerce/launch-promotion.service';
import type { PrismaService } from '../database/prisma.service';
import { parsePdfBranding } from './pdf-branding';
import { assertPdfExportAllowed, confirmMockCheckout, createMockCheckout, getPdfExportOffer } from './pdf-export-policy';

const ONE_PIXEL_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGP8EKTPwMDAxAAGABI3AXUK+U74AAAAAElFTkSuQmCC';

describe('PDF branding security', () => {
  it('accepts a normalized company name and a real PNG', () => {
    const branding = parsePdfBranding({ companyName: '  Test   Company  ', logoDataUrl: ONE_PIXEL_PNG });
    expect(branding.companyName).toBe('Test Company');
    expect(branding.logo?.subarray(1, 4).toString('ascii')).toBe('PNG');
  });

  it('rejects disguised or unsupported image data', () => {
    expect(() => parsePdfBranding({ logoDataUrl: 'data:image/png;base64,SGVsbG8=' }))
      .toThrow(BadRequestException);
    expect(() => parsePdfBranding({ logoDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+' }))
      .toThrow(BadRequestException);
  });
});

describe('PDF export policy and launch promotion', () => {
  const originalEnv = { ...process.env };
  let promotion: LaunchPromotionService;

  beforeEach(() => {
    process.env.NODE_ENV = 'development';
    process.env.PDF_EXPORT_MODE = 'mock';
    process.env.PDF_EXPORT_PRICE_MINOR = '14900';
    process.env.PDF_BRANDING_PRICE_MINOR = '4900';
    process.env.PDF_MOCK_PAYMENT_SECRET = 'test-only-secret-with-at-least-32-characters';
    process.env.LAUNCH_PROMO_CODE = 'START30';
    process.env.LAUNCH_PROMO_DISCOUNT = '30';
    process.env.LAUNCH_PROMO_LIMIT = '200';
    promotion = new LaunchPromotionService(new MemoryCommerceDatabase() as unknown as PrismaService);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('stores configured prices in minor units', () => {
    expect(getPdfExportOffer()).toEqual({
      mode: 'mock',
      status: 'payment_required',
      canExport: false,
      pdfPriceMinor: 14_900,
      brandingPriceMinor: 4_900,
      currency: 'MDL',
      fractionDigits: 2,
    });
  });

  it('rounds percentage discounts using integer minor-unit arithmetic', () => {
    expect(calculateDiscountMinor(499, 30)).toBe(150);
    expect(499 - calculateDiscountMinor(499, 30)).toBe(349);
  });

  it('does not consume the promotion until payment is confirmed', async () => {
    const checkout = await createMockCheckout('constructii', true, 'ru', 'START30', promotion);
    expect(checkout.status).toBe('pending');
    expect(checkout.pricing).toMatchObject({
      subtotalMinor: 19_800,
      discountMinor: 5_940,
      totalMinor: 13_860,
      discountPercent: 30,
      promoCode: 'START30',
    });
    expect(await promotion.status()).toMatchObject({ used: 0, remaining: 200, active: true });

    const paid = await confirmMockCheckout(checkout.checkoutToken, 'ru', promotion);
    expect(paid.status).toBe('paid');
    expect(paid.pricing.totalMinor).toBe(13_860);
    expect(await promotion.status()).toMatchObject({ used: 1, remaining: 199, active: true });
    expect(() => assertPdfExportAllowed('ru', paid.paymentToken, 'constructii', true)).not.toThrow();
    expect(() => assertPdfExportAllowed('ru', paid.paymentToken, 'constructii', false)).toThrow();

    await confirmMockCheckout(checkout.checkoutToken, 'ru', promotion);
    expect(await promotion.status()).toMatchObject({ used: 1, remaining: 199 });
  });

  it('enforces the global limit atomically at confirmation', async () => {
    process.env.LAUNCH_PROMO_LIMIT = '2';
    const checkouts = await Promise.all([
      createMockCheckout('constructii', false, 'ru', 'START30', promotion),
      createMockCheckout('constructii', false, 'ru', 'START30', promotion),
      createMockCheckout('constructii', false, 'ru', 'START30', promotion),
    ]);

    const results = await Promise.allSettled(checkouts.map((checkout) => confirmMockCheckout(checkout.checkoutToken, 'ru', promotion)));
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(await promotion.status()).toEqual({
      code: 'START30',
      discountPercent: 30,
      limit: 2,
      used: 2,
      remaining: 0,
      active: false,
    });
  });

  it('rejects an invalid promo code without changing the counter', async () => {
    await expect(createMockCheckout('constructii', false, 'ru', 'WRONG', promotion)).rejects.toThrow();
    expect(await promotion.status()).toMatchObject({ used: 0, remaining: 200 });
  });

  it('fails closed in production without an explicit payment integration', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.PDF_EXPORT_MODE;
    expect(getPdfExportOffer().canExport).toBe(false);
    expect(getPdfExportOffer().mode).toBe('placeholder');
  });
});

type MemoryPromotion = {
  id: string;
  code: string;
  discountPercent: number;
  usageLimit: number;
  used: number;
  active: boolean;
};

type MemoryCheckout = {
  id: string;
  categorySlug: string;
  branded: boolean;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  discountPercent: number;
  promoCode: string | null;
  currency: string;
  status: PaymentCheckoutStatus;
  provider: string;
  providerPaymentId: string | null;
  expiresAt: Date;
  confirmedAt: Date | null;
};

class MemoryCommerceDatabase {
  private promotions: MemoryPromotion[] = [];
  private checkouts = new Map<string, MemoryCheckout>();
  private redemptionCheckoutIds = new Set<string>();
  private transactionQueue: Promise<void> = Promise.resolve();

  promotion = {
    upsert: async ({ where, create, update }: {
      where: { code: string };
      create: Omit<MemoryPromotion, 'id' | 'used'>;
      update: Partial<MemoryPromotion>;
    }) => {
      const existing = this.promotions.find((item) => item.code === where.code);
      if (existing) {
        Object.assign(existing, update);
        return existing;
      }
      const created: MemoryPromotion = { ...create, id: `promo-${this.promotions.length + 1}`, used: 0 };
      this.promotions.push(created);
      return created;
    },
    findUnique: async ({ where }: { where: { code?: string; id?: string } }) =>
      this.promotions.find((item) => item.code === where.code || item.id === where.id) ?? null,
    findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
      const item = this.promotions.find((promotion) => promotion.id === where.id);
      if (!item) throw new Error('Promotion not found');
      return item;
    },
    create: async ({ data }: { data: Omit<MemoryPromotion, 'id' | 'used'> }) => {
      const created: MemoryPromotion = { ...data, id: `promo-${this.promotions.length + 1}`, used: 0 };
      this.promotions.push(created);
      return created;
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<MemoryPromotion> }) => {
      const item = this.promotions.find((promotion) => promotion.id === where.id);
      if (!item) throw new Error('Promotion not found');
      Object.assign(item, data);
      return item;
    },
    updateMany: async ({ where, data }: {
      where: { id: string; active: boolean; used: { lt: number } };
      data: { used: { increment: number } };
    }) => {
      const item = this.promotions.find((promotion) =>
        promotion.id === where.id && promotion.active === where.active && promotion.used < where.used.lt,
      );
      if (!item) return { count: 0 };
      item.used += data.used.increment;
      return { count: 1 };
    },
  };

  paymentCheckout = {
    create: async ({ data }: { data: Omit<MemoryCheckout, 'status' | 'provider' | 'providerPaymentId' | 'confirmedAt'> }) => {
      const created: MemoryCheckout = {
        ...data,
        status: PaymentCheckoutStatus.PENDING,
        provider: 'mock',
        providerPaymentId: null,
        confirmedAt: null,
      };
      this.checkouts.set(created.id, created);
      return created;
    },
    findUnique: async ({ where }: { where: { id: string } }) => this.checkouts.get(where.id) ?? null,
    update: async ({ where, data }: { where: { id: string }; data: Partial<MemoryCheckout> }) => {
      const item = this.checkouts.get(where.id);
      if (!item) throw new Error('Checkout not found');
      Object.assign(item, data);
      return item;
    },
  };

  promotionRedemption = {
    create: async ({ data }: { data: { checkoutId: string } }) => {
      if (this.redemptionCheckoutIds.has(data.checkoutId)) throw new Error('Duplicate redemption');
      this.redemptionCheckoutIds.add(data.checkoutId);
      return data;
    },
  };

  $queryRaw = async (_query: TemplateStringsArray, ..._values: unknown[]) => [];

  async $transaction<T>(operation: (tx: MemoryCommerceDatabase) => Promise<T>): Promise<T> {
    let release!: () => void;
    const previous = this.transactionQueue;
    this.transactionQueue = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    try {
      return await operation(this);
    } finally {
      release();
    }
  }
}
