import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CalculatorController } from './calculator/calculator.controller';
import { CalculatorService } from './calculator/calculator.service';
import { LaunchPromotionService } from './commerce/launch-promotion.service';
import { PrismaModule } from './database/prisma.module';
import { EstimatePricingEngine } from './modules/estimates/pricing/pricing-engine.service';
import { EstimatePdfService } from './pdf/estimate-pdf.service';

const isProduction = process.env.NODE_ENV === 'production';

@Module({
  imports: [
    PrismaModule,
    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: isProduction ? 120 : 10_000 },
      { name: 'calculate', ttl: 60_000, limit: isProduction ? 30 : 2_000 },
      { name: 'pdf', ttl: 60_000, limit: isProduction ? 10 : 200 },
    ]),
  ],
  controllers: [CalculatorController],
  providers: [
    CalculatorService,
    EstimatePricingEngine,
    EstimatePdfService,
    LaunchPromotionService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
