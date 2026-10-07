import { Injectable } from '@nestjs/common';
import path from 'path';
import PDFDocument from 'pdfkit';
import type { CalculatorService } from '../calculator/calculator.service';
import type { PdfBranding } from './pdf-branding';

type CalculationResult = ReturnType<CalculatorService['calculate']>;
type Locale = 'ru' | 'ro';

const PAGE = {
  margin: 42,
  footerY: 798,
  bottom: 776,
  width: 511,
} as const;

const COLOR = {
  ink: '#0B0B0B',
  body: '#5F5F5F',
  muted: '#7D7D7D',
  line: '#E6E6E6',
  pale: '#F5F5F5',
  blue: '#12A75C',
  blueDark: '#0D8B4B',
  cyan: '#27C871',
  blueTint: '#EEF8F2',
  coral: '#12A75C',
  amber: '#9A5A12',
  amberTint: '#FBF2E4',
  white: '#FFFFFF',
} as const;

const COPY = {
  ru: {
    title: 'Профессиональная смета',
    document: 'Документ',
    date: 'Дата',
    category: 'Категория',
    priceBook: 'Источник цен',
    estimatorPrices: 'Цены указаны сметчиком',
    duration: 'Срок',
    days: 'дн.',
    completeness: 'Полнота сметы',
    ready: 'Готова',
    review: 'Нужна проверка',
    draft: 'Черновик',
    works: 'Состав работ и материалов',
    description: 'Наименование',
    qty: 'Количество',
    unitPrice: 'Цена',
    amount: 'Сумма',
    labor: 'Работа',
    material: 'Материал',
    subtotal: 'Подытог',
    reserve: 'Резерв',
    margin: 'Наценка',
    vat: 'НДС',
    total: 'Итого к оплате',
    warnings: 'Что нужно проверить',
    missing: 'Не заполнено',
    generated: 'Сформировано в FORMA. Объёмы рассчитаны системой, цены указаны сметчиком.',
    page: 'Страница',
  },
  ro: {
    title: 'Deviz profesional',
    document: 'Document',
    date: 'Data',
    category: 'Categorie',
    priceBook: 'Sursa prețurilor',
    estimatorPrices: 'Prețuri indicate de devizier',
    duration: 'Durata',
    days: 'zile',
    completeness: 'Completarea devizului',
    ready: 'Pregatit',
    review: 'Necesita verificare',
    draft: 'Schita',
    works: 'Lucrari si materiale',
    description: 'Denumire',
    qty: 'Cantitate',
    unitPrice: 'Pret',
    amount: 'Suma',
    labor: 'Manopera',
    material: 'Material',
    subtotal: 'Subtotal',
    reserve: 'Rezerva',
    margin: 'Marja',
    vat: 'TVA',
    total: 'Total de plata',
    warnings: 'Elemente de verificat',
    missing: 'Date lipsa',
    generated: 'Generat în FORMA. Cantitățile sunt calculate, prețurile sunt indicate de devizier.',
    page: 'Pagina',
  },
} as const;

@Injectable()
export class EstimatePdfService {
  build(result: CalculationResult, locale: Locale, branding: PdfBranding = {}): Promise<Buffer> {
    const text = COPY[locale];
    const now = new Date();
    const documentNumber = this.documentNumber(result.category.slug, now);
    const brandName = this.clean(branding.companyName || 'FORMA');
    const doc = new PDFDocument({
      size: 'A4',
      margin: PAGE.margin,
      bufferPages: true,
      info: {
        Title: `${text.title} ${documentNumber}`,
        Author: brandName,
        Creator: 'FORMA',
      },
    });

    const regular = path.join(process.cwd(), 'assets', 'fonts', 'Arial-Regular.ttf');
    const bold = path.join(process.cwd(), 'assets', 'fonts', 'Arial-Bold.ttf');
    doc.registerFont('SmetaRegular', regular);
    doc.registerFont('SmetaBold', bold);
    doc.font('SmetaRegular');

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    const finished = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    let y = this.drawCoverHeader(doc, result, text, documentNumber, now, locale, branding, brandName);

    const totalDuration = result.stages.reduce((sum, stage) => sum + (stage.durationDays ?? 0), 0);
    y = this.drawMetaStrip(doc, y, [
      [text.category, result.category.name],
      [text.priceBook, text.estimatorPrices],
      [text.duration, totalDuration > 0 ? `${totalDuration} ${text.days}` : '—'],
    ]);
    y = this.drawQuality(doc, y, result, text);
    y = this.drawTotalsOverview(doc, y, result, text);

    y = this.sectionHeading(doc, y + 6, text.works);
    for (const [stageIndex, stage] of result.stages.entries()) {
      y = this.ensureSpace(doc, y, 100, result.category.name, brandName);
      y = this.drawStageHeading(doc, y, stageIndex + 1, stage, text);
      y = this.drawTableHeader(doc, y, text);

      for (const [lineIndex, line] of stage.lines.entries()) {
        doc.font('SmetaRegular').fontSize(8.2);
        const descriptionHeight = doc.heightOfString(this.clean(line.description), { width: 205 });
        const rowHeight = Math.max(34, descriptionHeight + 26);
        if (y + rowHeight > PAGE.bottom) {
          doc.addPage();
          this.drawContinuationHeader(doc, result.category.name, brandName);
          y = this.drawStageHeading(doc, 76, stageIndex + 1, stage, text);
          y = this.drawTableHeader(doc, y, text);
        }
        y = this.drawLine(doc, y, rowHeight, lineIndex, line, text, locale);
      }
      y += 9;
    }

    y = this.ensureSpace(doc, y, 132, result.category.name, brandName);
    y = this.drawFinalTotals(doc, y, result, text, locale);

    if (result.warnings.length > 0 || result.quality.missingFields.length > 0) {
      const warningLines = [
        ...(result.quality.missingFields.length
          ? [`${text.missing}: ${result.quality.missingFields.join(', ')}`]
          : []),
        ...result.warnings.map((warning) => warning.message),
      ];
      const warningHeight = warningLines.reduce((height, line) => {
        doc.font('SmetaRegular').fontSize(7.7);
        return height + doc.heightOfString(this.clean(line), { width: PAGE.width - 34 }) + 7;
      }, 42);
      y = this.ensureSpace(doc, y + 12, warningHeight, result.category.name, brandName);
      y = this.drawWarnings(doc, y, warningLines, text);
    }

    doc.font('SmetaRegular').fontSize(7.4).fillColor(COLOR.muted);
    const disclaimerHeight = doc.heightOfString(this.clean(result.disclaimer), { width: PAGE.width });
    y = this.ensureSpace(doc, y + 14, disclaimerHeight + 8, result.category.name, brandName);
    doc.text(this.clean(result.disclaimer), PAGE.margin, y, { width: PAGE.width, lineGap: 2 });

    this.drawFooters(doc, text.generated, text.page);
    doc.end();
    return finished;
  }

  private drawCoverHeader(
    doc: PDFKit.PDFDocument,
    result: CalculationResult,
    text: (typeof COPY)[Locale],
    documentNumber: string,
    now: Date,
    locale: Locale,
    branding: PdfBranding,
    brandName: string,
  ): number {
    const gradient = doc.linearGradient(PAGE.margin, PAGE.margin, PAGE.margin + PAGE.width, PAGE.margin + 132);
    gradient.stop(0, '#17191D').stop(0.62, '#25282A').stop(1, '#0D8B4B');
    doc.roundedRect(PAGE.margin, PAGE.margin, PAGE.width, 132, 8).fill(gradient);

    doc.roundedRect(PAGE.margin + 18, PAGE.margin + 17, 36, 36, 8).fill(COLOR.white);
    if (branding.logo) {
      try {
        doc.image(branding.logo, PAGE.margin + 20, PAGE.margin + 19, {
          fit: [32, 32],
          align: 'center',
          valign: 'center',
        });
      } catch {
        this.drawDefaultBrandMark(doc);
      }
    } else {
      this.drawDefaultBrandMark(doc);
    }
    doc.fillColor(COLOR.white).font('SmetaBold');
    const brandSize = this.fitFont(doc, brandName, 17, 10, 210);
    doc.fontSize(brandSize).text(brandName, PAGE.margin + 64, PAGE.margin + 19, {
      width: 210,
      lineBreak: false,
      ellipsis: true,
    });
    doc.fillColor('#BDEBCF').font('SmetaRegular').fontSize(7.2).text(text.title.toUpperCase(), PAGE.margin + 64, PAGE.margin + 42, {
      characterSpacing: 0.5,
      lineBreak: false,
    });

    doc.fillColor('#E8F0EB').font('SmetaRegular').fontSize(7.6);
    doc.text(`${text.document}: ${documentNumber}`, PAGE.margin + 300, PAGE.margin + 20, { width: 190, align: 'right' });
    doc.text(`${text.date}: ${this.formatDate(now, locale)}`, PAGE.margin + 300, PAGE.margin + 35, { width: 190, align: 'right' });

    doc.fillColor(COLOR.white).font('SmetaBold');
    const title = this.clean(result.category.name);
    const size = this.fitFont(doc, title, 25, 17, 355);
    doc.fontSize(size).text(title, PAGE.margin + 18, PAGE.margin + 76, { width: 360, lineBreak: false, ellipsis: true });

    const status = text[result.quality.status];
    doc.roundedRect(PAGE.margin + 395, PAGE.margin + 78, 96, 28, 8).fill('#FFFFFF');
    doc.fillColor(COLOR.blueDark).font('SmetaBold').fontSize(7.4).text(status.toUpperCase(), PAGE.margin + 402, PAGE.margin + 88, {
      width: 82,
      align: 'center',
      lineBreak: false,
      ellipsis: true,
    });
    return PAGE.margin + 148;
  }

  private drawDefaultBrandMark(doc: PDFKit.PDFDocument): void {
    doc.fillColor(COLOR.blue).font('SmetaBold').fontSize(14).text('V', PAGE.margin + 18, PAGE.margin + 27, {
      width: 36,
      align: 'center',
      lineBreak: false,
    });
  }

  private drawContinuationHeader(doc: PDFKit.PDFDocument, categoryName: string, brandName: string): void {
    doc.rect(0, 0, doc.page.width, 6).fill(COLOR.blue);
    doc.fillColor(COLOR.blueDark).font('SmetaBold').fontSize(9).text(brandName, PAGE.margin, 38, {
      width: 190,
      lineBreak: false,
      ellipsis: true,
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(8).text(this.clean(categoryName), PAGE.margin + 215, 39, {
      width: PAGE.width - 215,
      align: 'right',
      lineBreak: false,
      ellipsis: true,
    });
    doc.moveTo(PAGE.margin, 59).lineTo(PAGE.margin + PAGE.width, 59).lineWidth(0.6).strokeColor(COLOR.line).stroke();
  }

  private drawMetaStrip(doc: PDFKit.PDFDocument, y: number, items: Array<[string, string]>): number {
    const gap = 8;
    const width = (PAGE.width - gap * 2) / 3;
    for (const [index, item] of items.entries()) {
      const x = PAGE.margin + index * (width + gap);
      doc.roundedRect(x, y, width, 48, 8).fill(COLOR.pale);
      doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(6.8).text(this.clean(item[0]).toUpperCase(), x + 10, y + 9, {
        width: width - 20,
        lineBreak: false,
      });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(8.2).text(this.clean(item[1]), x + 10, y + 25, {
        width: width - 20,
        lineBreak: false,
        ellipsis: true,
      });
    }
    return y + 61;
  }

  private drawQuality(
    doc: PDFKit.PDFDocument,
    y: number,
    result: CalculationResult,
    text: (typeof COPY)[Locale],
  ): number {
    doc.fillColor(COLOR.body).font('SmetaBold').fontSize(8).text(text.completeness, PAGE.margin, y, { lineBreak: false });
    doc.fillColor(COLOR.blueDark).font('SmetaBold').fontSize(10).text(`${result.quality.score}%`, PAGE.margin + PAGE.width - 55, y - 1, {
      width: 55,
      align: 'right',
      lineBreak: false,
    });
    doc.roundedRect(PAGE.margin, y + 17, PAGE.width, 6, 3).fill('#E6E6E6');
    const qualityGradient = doc.linearGradient(PAGE.margin, y + 17, PAGE.margin + PAGE.width, y + 17);
    qualityGradient.stop(0, '#72D59F').stop(0.52, '#26BB6D').stop(1, '#0D8B4B');
    doc.roundedRect(PAGE.margin, y + 17, PAGE.width * (result.quality.score / 100), 6, 3).fill(qualityGradient);
    return y + 38;
  }

  private drawTotalsOverview(
    doc: PDFKit.PDFDocument,
    y: number,
    result: CalculationResult,
    text: (typeof COPY)[Locale],
  ): number {
    const gradient = doc.linearGradient(PAGE.margin, y, PAGE.margin + PAGE.width, y + 72);
    gradient.stop(0, '#17191D').stop(0.65, '#25282A').stop(1, '#0D8B4B');
    doc.roundedRect(PAGE.margin, y, PAGE.width, 72, 8).fill(gradient);
    doc.fillColor('#BDEBCF').font('SmetaBold').fontSize(7).text(text.total.toUpperCase(), PAGE.margin + 16, y + 14, { lineBreak: false });
    doc.fillColor(COLOR.white).font('SmetaBold').fontSize(21).text(this.formatMoney(result.totals.grandTotalWithVat), PAGE.margin + 16, y + 30, {
      width: 220,
      lineBreak: false,
    });
    const details = [
      [text.labor, result.totals.laborTotal],
      [text.material, result.totals.materialTotal],
      [text.subtotal, result.totals.subtotal],
    ] as const;
    details.forEach(([label, value], index) => {
      const x = PAGE.margin + 270 + index * 78;
      doc.fillColor('#BDEBCF').font('SmetaRegular').fontSize(6.5).text(label, x, y + 17, { width: 70, lineBreak: false });
      doc.fillColor(COLOR.white).font('SmetaBold').fontSize(8).text(this.formatMoney(value), x, y + 34, { width: 70, lineBreak: false, ellipsis: true });
    });
    return y + 89;
  }

  private sectionHeading(doc: PDFKit.PDFDocument, y: number, title: string): number {
    doc.roundedRect(PAGE.margin, y, 28, 28, 8).fill(COLOR.blueTint);
    doc.fillColor(COLOR.blueDark).font('SmetaBold').fontSize(10).text('01', PAGE.margin, y + 9, { width: 28, align: 'center', lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(12).text(this.clean(title), PAGE.margin + 39, y + 8, { lineBreak: false });
    return y + 40;
  }

  private drawStageHeading(
    doc: PDFKit.PDFDocument,
    y: number,
    index: number,
    stage: CalculationResult['stages'][number],
    text: (typeof COPY)[Locale],
  ): number {
    doc.roundedRect(PAGE.margin, y, PAGE.width, 34, 8).fill(COLOR.pale);
    doc.roundedRect(PAGE.margin + 7, y + 7, 20, 20, 6).fill(COLOR.blue);
    doc.fillColor(COLOR.white).font('SmetaBold').fontSize(7.5).text(String(index).padStart(2, '0'), PAGE.margin + 7, y + 14, {
      width: 20,
      align: 'center',
      lineBreak: false,
    });
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(9).text(this.clean(stage.name), PAGE.margin + 36, y + 10, {
      width: 310,
      lineBreak: false,
      ellipsis: true,
    });
    const duration = stage.durationDays ? ` · ${stage.durationDays} ${text.days}` : '';
    doc.fillColor(COLOR.blueDark).font('SmetaBold').fontSize(8.5).text(`${this.formatMoney(stage.total)}${duration}`, PAGE.margin + 350, y + 10, {
      width: 150,
      align: 'right',
      lineBreak: false,
      ellipsis: true,
    });
    return y + 40;
  }

  private drawTableHeader(doc: PDFKit.PDFDocument, y: number, text: (typeof COPY)[Locale]): number {
    doc.rect(PAGE.margin, y, PAGE.width, 24).fill(COLOR.blueTint);
    const columns = [
      [PAGE.margin + 6, 22, '#'],
      [PAGE.margin + 28, 205, text.description],
      [PAGE.margin + 233, 68, text.qty],
      [PAGE.margin + 301, 96, text.unitPrice],
      [PAGE.margin + 397, 108, text.amount],
    ] as const;
    doc.fillColor(COLOR.blueDark).font('SmetaBold').fontSize(6.7);
    columns.forEach(([x, width, label], index) => doc.text(this.clean(label).toUpperCase(), x, y + 9, {
      width,
      align: index > 1 ? 'right' : 'left',
      lineBreak: false,
    }));
    return y + 24;
  }

  private drawLine(
    doc: PDFKit.PDFDocument,
    y: number,
    height: number,
    index: number,
    line: CalculationResult['stages'][number]['lines'][number],
    text: (typeof COPY)[Locale],
    locale: Locale,
  ): number {
    if (index % 2 === 1) doc.rect(PAGE.margin, y, PAGE.width, height).fill('#FAFAFA');
    doc.fillColor(COLOR.muted).font('SmetaRegular').fontSize(7.4).text(String(index + 1), PAGE.margin + 6, y + 9, { width: 18, lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaRegular').fontSize(8.2).text(this.clean(line.description), PAGE.margin + 28, y + 7, { width: 200, lineGap: 1 });
    doc.fillColor(line.kind === 'labor' ? COLOR.blueDark : COLOR.amber).font('SmetaBold').fontSize(6.3).text(
      line.kind === 'labor' ? text.labor.toUpperCase() : text.material.toUpperCase(),
      PAGE.margin + 28,
      y + height - 10,
      { width: 120, lineBreak: false },
    );
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(7.8).text(`${this.formatQty(line.qty, locale)} ${this.clean(line.unit)}`, PAGE.margin + 233, y + 9, { width: 62, align: 'right', lineBreak: false });
    doc.text(this.formatMoney(line.unitPrice), PAGE.margin + 301, y + 9, { width: 90, align: 'right', lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaBold').text(this.formatMoney(line.lineTotal), PAGE.margin + 397, y + 9, { width: 102, align: 'right', lineBreak: false });
    doc.moveTo(PAGE.margin, y + height).lineTo(PAGE.margin + PAGE.width, y + height).lineWidth(0.45).strokeColor(COLOR.line).stroke();
    return y + height;
  }

  private drawFinalTotals(
    doc: PDFKit.PDFDocument,
    y: number,
    result: CalculationResult,
    text: (typeof COPY)[Locale],
    locale: Locale,
  ): number {
    const rows = [
      [text.labor, result.totals.laborTotal],
      [text.material, result.totals.materialTotal],
      [text.subtotal, result.totals.subtotal],
      ...(result.totals.riskReserveAmount > 0 ? [[`${text.reserve} (${result.assumptions.riskReservePct}%)`, result.totals.riskReserveAmount]] : []),
      ...(result.totals.marginAmount > 0 ? [[`${text.margin} (${result.assumptions.marginPct}%)`, result.totals.marginAmount]] : []),
      ...(result.totals.vatAmount > 0 ? [[`${text.vat} (${result.assumptions.vatRate}%)`, result.totals.vatAmount]] : []),
    ] as Array<[string, number]>;
    const boxWidth = 260;
    const x = PAGE.margin + PAGE.width - boxWidth;
    doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(7).text(text.subtotal.toUpperCase(), x, y, { width: boxWidth, align: 'right', lineBreak: false });
    y += 17;
    for (const [label, value] of rows) {
      doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(8).text(this.clean(label), x, y, { width: 130, lineBreak: false });
      doc.fillColor(COLOR.ink).font('SmetaBold').text(this.formatMoney(value), x + 130, y, { width: 130, align: 'right', lineBreak: false });
      y += 16;
    }
    const gradient = doc.linearGradient(x, y + 3, x + boxWidth, y + 37);
    gradient.stop(0, COLOR.blueDark).stop(0.68, COLOR.blue).stop(1, COLOR.cyan);
    doc.roundedRect(x, y + 3, boxWidth, 36, 8).fill(gradient);
    doc.fillColor(COLOR.white).font('SmetaBold').fontSize(9).text(text.total, x + 12, y + 16, { width: 105, lineBreak: false });
    doc.fontSize(12).text(this.formatMoney(result.totals.grandTotalWithVat), x + 112, y + 14, { width: boxWidth - 124, align: 'right', lineBreak: false });
    return y + 48;
  }

  private drawWarnings(doc: PDFKit.PDFDocument, y: number, lines: string[], text: (typeof COPY)[Locale]): number {
    const heights = lines.map((line) => {
      doc.font('SmetaRegular').fontSize(7.7);
      return doc.heightOfString(this.clean(line), { width: PAGE.width - 34 }) + 7;
    });
    const height = 35 + heights.reduce((sum, item) => sum + item, 0);
    doc.roundedRect(PAGE.margin, y, PAGE.width, height, 8).fill(COLOR.amberTint).strokeColor('#EBCB8D').lineWidth(0.7).stroke();
    doc.fillColor(COLOR.amber).font('SmetaBold').fontSize(8).text(text.warnings.toUpperCase(), PAGE.margin + 14, y + 11, { lineBreak: false });
    let lineY = y + 30;
    lines.forEach((line, index) => {
      doc.circle(PAGE.margin + 16, lineY + 4, 2).fill(index === 0 ? COLOR.coral : COLOR.amber);
      doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(7.7).text(this.clean(line), PAGE.margin + 25, lineY, {
        width: PAGE.width - 39,
        lineGap: 1,
      });
      lineY += heights[index];
    });
    return y + height;
  }

  private drawFooters(doc: PDFKit.PDFDocument, note: string, pageLabel: string): void {
    const range = doc.bufferedPageRange();
    for (let index = range.start; index < range.start + range.count; index += 1) {
      doc.switchToPage(index);
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.moveTo(PAGE.margin, PAGE.footerY - 9).lineTo(PAGE.margin + PAGE.width, PAGE.footerY - 9).lineWidth(0.5).strokeColor(COLOR.line).stroke();
      doc.fillColor(COLOR.muted).font('SmetaRegular').fontSize(6.8).text(this.clean(note), PAGE.margin, PAGE.footerY, {
        width: PAGE.width - 100,
        lineBreak: false,
        ellipsis: true,
      });
      doc.text(`${pageLabel} ${index - range.start + 1} / ${range.count}`, PAGE.margin + PAGE.width - 95, PAGE.footerY, {
        width: 95,
        align: 'right',
        lineBreak: false,
      });
      doc.page.margins.bottom = bottom;
    }
  }

  private ensureSpace(doc: PDFKit.PDFDocument, y: number, height: number, categoryName: string, brandName: string): number {
    if (y + height <= PAGE.bottom) return y;
    doc.addPage();
    this.drawContinuationHeader(doc, categoryName, brandName);
    return 76;
  }

  private documentNumber(slug: string, date: Date): string {
    const stamp = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('');
    const suffix = date.getTime().toString(36).slice(-5).toUpperCase();
    return `SM-${stamp}-${slug.slice(0, 4).toUpperCase()}-${suffix}`;
  }

  private formatMoney(value: number): string {
    const [integer, decimals] = Math.abs(value).toFixed(2).split('.');
    const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return `${value < 0 ? '-' : ''}${grouped},${decimals} MDL`;
  }

  private formatQty(value: number, locale: Locale): string {
    return new Intl.NumberFormat(locale === 'ru' ? 'ru-MD' : 'ro-MD', { maximumFractionDigits: 2 }).format(value);
  }

  private formatDate(value: Date, locale: Locale): string {
    return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-MD' : 'ro-MD', { day: '2-digit', month: 'long', year: 'numeric' }).format(value);
  }

  private fitFont(doc: PDFKit.PDFDocument, value: string, max: number, min: number, width: number): number {
    let size = max;
    while (size > min && doc.fontSize(size).widthOfString(value) > width) size -= 0.5;
    return size;
  }

  private clean(value: unknown): string {
    return String(value ?? '')
      .normalize('NFC')
      .replace(/[\u00A0\u2000-\u200F\u2028\u2029\u202F\u205F\u2060\u2066-\u2069\u3000\uFEFF]/g, ' ')
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
