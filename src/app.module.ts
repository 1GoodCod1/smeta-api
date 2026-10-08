import { Module } from '@nestjs/common';
import { CalculatorController } from './calculator/calculator.controller';
import { CalculatorService } from './calculator/calculator.service';
import { LaunchPromotionService } from './commerce/launch-promotion.service';
import { PrismaModule } from './database/prisma.module';
import { EstimatePricingEngine } from './modules/estimates/pricing/pricing-engine.service';
import { EstimatePdfService } from './pdf/estimate-pdf.service';

@Module({
  imports: [PrismaModule],
  controllers: [CalculatorController],
  providers: [
    CalculatorService,
    EstimatePricingEngine,
    EstimatePdfService,
    LaunchPromotionService,
  ],
})
export class AppModule {}
