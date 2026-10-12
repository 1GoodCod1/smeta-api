import { BadRequestException, Body, Controller, Get, HttpCode, NotFoundException, Param, Post, Query, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { EstimatePdfService } from '../pdf/estimate-pdf.service';
import { LaunchPromotionService } from '../commerce/launch-promotion.service';
import { ConfirmPdfCheckoutDto, ExportEstimatePdfDto, PdfCheckoutDto } from '../pdf/export-estimate-pdf.dto';
import { parsePdfBranding } from '../pdf/pdf-branding';
import { assertPdfExportAllowed, confirmMockCheckout, createMockCheckout, getPdfExportOffer } from '../pdf/pdf-export-policy';
import { CalculateDto } from './calculate.dto';
import { CalculatorService } from './calculator.service';

@Controller()
export class CalculatorController {
  constructor(
    private readonly calculator: CalculatorService,
    private readonly pdf: EstimatePdfService,
    private readonly launchPromotion: LaunchPromotionService,
  ) {}

  @Get('health')
  health() {
    return { status: 'ok', service: 'smeta-api' };
  }

  @Get('categories')
  categories(@Query('lang') lang?: string) {
    return this.calculator.listCategories(lang === 'ro' ? 'ro' : 'ru');
  }

  @Get('categories/:slug')
  category(@Param('slug') slug: string, @Query('lang') lang?: string) {
    const result = this.calculator.getCategory(slug, lang === 'ro' ? 'ro' : 'ru');
    if (!result) throw new NotFoundException('Category not found');
    return result;
  }

  @Post('calculate')
  calculate(@Body() input: CalculateDto) {
    return this.calculator.calculate(input);
  }

  @Post('export/pdf')
  @HttpCode(200)
  async exportPdf(
    @Body() input: ExportEstimatePdfDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const branded = Boolean(input.branding?.companyName?.trim() || input.branding?.logoDataUrl);
    assertPdfExportAllowed(input.locale ?? 'ru', input.paymentToken, input.categorySlug, branded);
    const branding = parsePdfBranding(input.branding);
    const result = this.calculator.calculate(input);
    if (result.stages.length === 0 || result.totals.grandTotalWithVat <= 0) {
      throw new BadRequestException(input.locale === 'ro'
        ? 'Devizul gol sau cu total zero nu poate fi exportat.'
        : 'Пустую смету или смету с нулевым итогом нельзя экспортировать.');
    }
    if (!result.pricing.complete) {
      throw new BadRequestException(input.locale === 'ro'
        ? 'Completați toate prețurile utilizate înainte de exportul PDF.'
        : 'Перед экспортом PDF заполните все используемые цены сметчика.');
    }
    const projectTitle = input.projectTitle?.normalize('NFC').replace(/\s+/g, ' ').trim() || undefined;
    const buffer = await this.pdf.build(result, input.locale ?? 'ru', branding, projectTitle);
    const date = new Date().toISOString().slice(0, 10);
    const filename = `forma-${result.category.slug}-${date}.pdf`;
    const displayFilename = `${projectTitle || result.category.name}-${date}.pdf`
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
    const encodedFilename = encodeURIComponent(displayFilename).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);

    response.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`,
      'Content-Length': String(buffer.length),
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(buffer);
  }

  @Get('export/offer')
  exportOffer() {
    return getPdfExportOffer();
  }

  @Get('promotions/launch')
  launchPromotionStatus() {
    return this.launchPromotion.status();
  }

  @Post('export/checkout')
  @HttpCode(200)
  checkout(@Body() input: PdfCheckoutDto) {
    return createMockCheckout(input.categorySlug, input.branded, input.locale ?? 'ru', input.promoCode, this.launchPromotion);
  }

  @Post('export/checkout/confirm')
  @HttpCode(200)
  confirmCheckout(@Body() input: ConfirmPdfCheckoutDto) {
    return confirmMockCheckout(input.checkoutToken, input.locale ?? 'ru', this.launchPromotion);
  }
}
