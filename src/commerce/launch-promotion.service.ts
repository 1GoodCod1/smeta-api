import { Injectable } from '@nestjs/common';
import { PaymentCheckoutStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { getCommerceConfig } from './commerce-config';

export type LaunchPromotionStatus = {
  code: string;
  discountPercent: number;
  limit: number;
  used: number;
  remaining: number;
  active: boolean;
};

export type CheckoutRecord = {
  id: string;
  categorySlug: string;
  branded: boolean;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  discountPercent: number;
  promoCode: string | null;
  currency: string;
  expiresAt: Date;
};

export type ConfirmedCheckout = {
  alreadyConfirmed: boolean;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  discountPercent: number;
  promoCode: string | null;
  currency: string;
};

export class PromotionExhaustedError extends Error {}
export class CheckoutPersistenceError extends Error {}

@Injectable()
export class LaunchPromotionService {
  constructor(private readonly prisma: PrismaService) {}

  async status(): Promise<LaunchPromotionStatus> {
    const promotion = await this.syncConfiguredPromotion(this.prisma);
    return this.toStatus(promotion);
  }

  async recordCheckout(record: CheckoutRecord): Promise<void> {
    await this.prisma.paymentCheckout.create({
      data: {
        id: record.id,
        categorySlug: record.categorySlug,
        branded: record.branded,
        subtotalMinor: record.subtotalMinor,
        discountMinor: record.discountMinor,
        totalMinor: record.totalMinor,
        discountPercent: record.discountPercent,
        promoCode: record.promoCode,
        currency: record.currency,
        expiresAt: record.expiresAt,
      },
    });
  }

  async confirmPayment(checkoutId: string, providerPaymentId: string): Promise<ConfirmedCheckout> {
    if (!/^[a-f0-9]{24}$/i.test(checkoutId)) throw new CheckoutPersistenceError('Invalid checkout id');
    if (!/^mock:[a-f0-9]{24}$/i.test(providerPaymentId)) throw new CheckoutPersistenceError('Invalid provider payment id');

    const confirm = () => this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "payment_checkouts" WHERE "id" = ${checkoutId} FOR UPDATE`;
      const checkout = await tx.paymentCheckout.findUnique({ where: { id: checkoutId } });
      if (!checkout) throw new CheckoutPersistenceError('Checkout not found');
      if (checkout.status === PaymentCheckoutStatus.PAID) {
        if (checkout.providerPaymentId !== providerPaymentId) throw new CheckoutPersistenceError('Payment id mismatch');
        return this.toConfirmedCheckout(checkout, true);
      }
      if (checkout.status !== PaymentCheckoutStatus.PENDING || checkout.expiresAt.getTime() < Date.now()) {
        if (checkout.status === PaymentCheckoutStatus.PENDING) {
          await tx.paymentCheckout.update({ where: { id: checkout.id }, data: { status: PaymentCheckoutStatus.EXPIRED } });
        }
        throw new CheckoutPersistenceError('Checkout is not payable');
      }

      if (checkout.promoCode) {
        const promotion = await this.syncConfiguredPromotion(tx);
        if (checkout.promoCode !== promotion.code || checkout.discountPercent !== promotion.discountPercent) {
          throw new CheckoutPersistenceError('Promotion configuration mismatch');
        }
        const reserved = await tx.promotion.updateMany({
          where: { id: promotion.id, active: true, used: { lt: promotion.usageLimit } },
          data: { used: { increment: 1 } },
        });
        if (reserved.count !== 1) throw new PromotionExhaustedError('Promotion limit reached');
        const updated = await tx.promotion.findUniqueOrThrow({ where: { id: promotion.id } });
        if (updated.used >= updated.usageLimit) {
          await tx.promotion.update({ where: { id: updated.id }, data: { active: false } });
        }
        await tx.promotionRedemption.create({
          data: {
            promotionId: promotion.id,
            checkoutId: checkout.id,
            providerPaymentId,
            discountMinor: checkout.discountMinor,
          },
        });
      }

      const confirmed = await tx.paymentCheckout.update({
        where: { id: checkout.id },
        data: {
          status: PaymentCheckoutStatus.PAID,
          providerPaymentId,
          confirmedAt: new Date(),
        },
      });
      return this.toConfirmedCheckout(confirmed, false);
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 5_000,
      timeout: 10_000,
    });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await confirm();
      } catch (reason: unknown) {
        const retryable = reason instanceof Prisma.PrismaClientKnownRequestError && reason.code === 'P2034';
        if (!retryable || attempt === 2) throw reason;
      }
    }
    throw new CheckoutPersistenceError('Payment confirmation failed');
  }

  private async syncConfiguredPromotion(client: PrismaService | Prisma.TransactionClient) {
    const config = getCommerceConfig();
    const existing = await client.promotion.upsert({
      where: { code: config.launchPromoCode },
      create: {
        code: config.launchPromoCode,
        discountPercent: config.launchPromoDiscount,
        usageLimit: config.launchPromoLimit,
        active: true,
      },
      update: { discountPercent: config.launchPromoDiscount },
    });
    const usageLimit = Math.max(config.launchPromoLimit, existing.used);
    const active = existing.used < usageLimit;
    if (
      existing.discountPercent === config.launchPromoDiscount
      && existing.usageLimit === usageLimit
      && existing.active === active
    ) return existing;
    return client.promotion.update({
      where: { id: existing.id },
      data: {
        discountPercent: config.launchPromoDiscount,
        usageLimit,
        active,
      },
    });
  }

  private toStatus(promotion: { code: string; discountPercent: number; usageLimit: number; used: number; active: boolean }): LaunchPromotionStatus {
    const remaining = Math.max(0, promotion.usageLimit - promotion.used);
    return {
      code: promotion.code,
      discountPercent: promotion.discountPercent,
      limit: promotion.usageLimit,
      used: promotion.used,
      remaining,
      active: promotion.active && remaining > 0,
    };
  }

  private toConfirmedCheckout(checkout: {
    subtotalMinor: number;
    discountMinor: number;
    totalMinor: number;
    discountPercent: number;
    promoCode: string | null;
    currency: string;
  }, alreadyConfirmed: boolean): ConfirmedCheckout {
    return {
      alreadyConfirmed,
      subtotalMinor: checkout.subtotalMinor,
      discountMinor: checkout.discountMinor,
      totalMinor: checkout.totalMinor,
      discountPercent: checkout.discountPercent,
      promoCode: checkout.promoCode,
      currency: checkout.currency,
    };
  }
}
