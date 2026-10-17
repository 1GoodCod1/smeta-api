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
  ink: '#171717',
  body: '#525252',
  muted: '#858585',
  line: '#E2E2E2',
  pale: '#F5F5F5',
  paper: '#FAFAFA',
  charcoal: '#171717',
  blue: '#171717',
  blueDark: '#292929',
  cyan: '#737373',
  blueTint: '#F1F1F1',
  coral: '#171717',
  coralSoft: '#F1F1F1',
  amber: '#A66B25',
  amberTint: '#FFF4E5',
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
    equipment: 'Техника',
    subcontract: 'Субподряд',
    subtotal: 'Подытог',
    reserve: 'Резерв',
    margin: 'Наценка',
    vat: 'НДС',
    total: 'Итого к оплате',
    warnings: 'Что нужно проверить',
    missing: 'Не заполнено',
    object: 'Объект',
    location: 'Адрес',
    roofSystem: 'Система',
    validity: 'Предложение',
    warranty: 'Гарантия',
    months: 'мес.',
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
    equipment: 'Utilaj',
    subcontract: 'Subcontract',
    subtotal: 'Subtotal',
    reserve: 'Rezerva',
    margin: 'Marja',
    vat: 'TVA',
    total: 'Total de plata',
    warnings: 'Elemente de verificat',
    missing: 'Date lipsa',
    object: 'Obiect',
    location: 'Adresă',
    roofSystem: 'Sistem',
    validity: 'Oferta',
    warranty: 'Garanție',
    months: 'luni',
    generated: 'Generat în FORMA. Cantitățile sunt calculate, prețurile sunt indicate de devizier.',
    page: 'Pagina',
  },
} as const;

@Injectable()
export class EstimatePdfService {
  build(result: CalculationResult, locale: Locale, branding: PdfBranding = {}, projectTitle?: string): Promise<Buffer> {
    const text = COPY[locale];
    const now = new Date();
    const documentNumber = this.documentNumber(result.category.slug, now);
    const brandName = this.clean(branding.companyName || 'FORMA');
    const estimateTitle = this.clean(projectTitle || result.projectSummary?.title || result.category.name);
    const doc = new PDFDocument({
      size: 'A4',
      margin: PAGE.margin,
      bufferPages: true,
      info: {
        Title: `${estimateTitle} — ${documentNumber}`,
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

    this.drawPageBackground(doc, true);
    let y = this.drawCoverHeader(doc, result, text, documentNumber, now, locale, branding, brandName, estimateTitle);

    y = this.drawMetaStrip(doc, y, [
      [text.category, result.category.name],
      [text.priceBook, text.estimatorPrices],
      [text.duration, result.durationDays ? `${result.durationDays} ${text.days}` : '—'],
    ]);
    if (result.projectSummary?.type === 'construction') y = this.drawConstructionProjectSummary(doc, y, result.projectSummary, text, locale, result.totals.grandTotalWithVat);
    if (result.projectSummary?.type === 'roof') y = this.drawRoofProjectSummary(doc, y, result.projectSummary, text, locale);
    if (result.projectSummary?.type === 'windows_doors') y = this.drawWindowsDoorsProjectSummary(doc, y, result.projectSummary, text, locale);
    if (result.projectSummary?.type === 'solar') y = this.drawSolarProjectSummary(doc, y, result.projectSummary, text, locale);
    if (result.projectSummary?.type === 'facade') y = this.drawFacadeProjectSummary(doc, y, result.projectSummary, text, locale);
    y = this.drawQuality(doc, y, result, text);
    y = this.drawTotalsOverview(doc, y, result, text);

    y = this.sectionHeading(doc, y + 6, text.works);
    for (const [stageIndex, stage] of result.stages.entries()) {
      y = this.ensureSpace(doc, y, 100, result.category.name, brandName);
      y = this.drawStageHeading(doc, y, stageIndex + 1, stage, text);
      y = this.drawTableHeader(doc, y, text);

      for (const [lineIndex, line] of stage.lines.entries()) {
        doc.font('SmetaRegular').fontSize(8.2);
        const descriptionHeight = doc.heightOfString(this.clean(line.description), { width: 194, lineGap: 1 });
        const rowHeight = Math.max(38, descriptionHeight + 30);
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

    y = this.ensureSpace(doc, y, 200, result.category.name, brandName);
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
    estimateTitle: string,
  ): number {
    const x = PAGE.margin;
    const y = PAGE.margin;
    const width = PAGE.width;
    const height = 154;

    doc.lineWidth(0.8).roundedRect(x, y, width, height, 14).fillAndStroke(COLOR.white, COLOR.line);

    if (branding.logo) {
      try {
        doc.image(branding.logo, x + 20, y + 20, {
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
    doc.fillColor(COLOR.ink).font('SmetaBold');
    const brandSize = this.fitFont(doc, brandName, 15, 9, 220);
    doc.fontSize(brandSize).text(brandName, x + 64, y + 21, {
      width: 210,
      lineBreak: false,
      ellipsis: true,
    });
    doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(6.5).text(text.title.toUpperCase(), x + 64, y + 43, {
      characterSpacing: 0.8,
      lineBreak: false,
    });

    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(7.2);
    doc.text(`${text.document}: ${documentNumber}`, x + 304, y + 23, { width: 174, align: 'right' });
    doc.text(`${text.date}: ${this.formatDate(now, locale)}`, x + 304, y + 38, { width: 174, align: 'right' });

    doc.moveTo(x + 20, y + 72).lineTo(x + width - 20, y + 72).lineWidth(0.7).strokeColor(COLOR.line).stroke();
    doc.fillColor(COLOR.ink).font('SmetaBold');
    const title = estimateTitle;
    const size = this.fitFont(doc, title, 30, 19, 350);
    doc.fontSize(size).text(title, x + 20, y + 87, { width: 355, lineBreak: false, ellipsis: true });

    const status = text[result.quality.status];
    const statusColor = result.quality.status === 'ready'
      ? COLOR.white
      : result.quality.status === 'review'
        ? COLOR.amber
        : COLOR.muted;
    doc.roundedRect(x + 389, y + 91, 99, 31, 10).fill(COLOR.charcoal);
    doc.circle(x + 404, y + 106.5, 3.2).fill(statusColor);
    doc.fillColor(COLOR.white).font('SmetaBold').fontSize(7).text(status.toUpperCase(), x + 412, y + 102, {
      width: 66,
      align: 'center',
      lineBreak: false,
      ellipsis: true,
    });
    return y + height + 22;
  }

  private drawDefaultBrandMark(doc: PDFKit.PDFDocument): void {
    doc.save();
    doc.roundedRect(PAGE.margin + 20, PAGE.margin + 20, 32, 32, 9).fill(COLOR.charcoal);
    doc.fillColor(COLOR.white).font('SmetaBold').fontSize(23).text('f', PAGE.margin + 20, PAGE.margin + 23, {
      width: 32,
      align: 'center',
      lineBreak: false,
    });
    doc.restore();
  }

  private drawContinuationHeader(doc: PDFKit.PDFDocument, categoryName: string, brandName: string): void {
    this.drawPageBackground(doc, false);
    doc.lineWidth(0.7).roundedRect(PAGE.margin, 28, PAGE.width, 34, 10).fillAndStroke(COLOR.white, COLOR.line);
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(9).text(brandName, PAGE.margin + 15, 41, {
      width: 190,
      lineBreak: false,
      ellipsis: true,
    });
    doc.fillColor(COLOR.muted).font('SmetaRegular').fontSize(8).text(this.clean(categoryName), PAGE.margin + 215, 41, {
      width: PAGE.width - 228,
      align: 'right',
      lineBreak: false,
      ellipsis: true,
    });
  }

  private drawPageBackground(doc: PDFKit.PDFDocument, _cover: boolean): void {
    doc.save();
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(COLOR.paper);
    doc.restore();
  }

  private drawMetaStrip(doc: PDFKit.PDFDocument, y: number, items: Array<[string, string]>): number {
    const gap = 10;
    const width = (PAGE.width - gap * 2) / 3;
    for (const [index, item] of items.entries()) {
      const x = PAGE.margin + index * (width + gap);
      doc.lineWidth(0.7).roundedRect(x, y, width, 50, 10).fillAndStroke(COLOR.white, COLOR.line);
      doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(6.4).text(this.clean(item[0]).toUpperCase(), x + 12, y + 12, {
        width: width - 24,
        lineBreak: false,
      });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(8.5).text(this.clean(item[1]), x + 12, y + 30, {
        width: width - 24,
        lineBreak: false,
        ellipsis: true,
      });
    }
    return y + 64;
  }

  private drawConstructionProjectSummary(
    doc: PDFKit.PDFDocument,
    y: number,
    project: Extract<NonNullable<CalculationResult['projectSummary']>, { type: 'construction' }>,
    text: (typeof COPY)[Locale],
    locale: Locale,
    grandTotalWithVat = 0,
  ): number {
    const objectLabels = locale === 'ru'
      ? { house:'Частный дом',multi_residential:'Многоквартирный дом',commercial:'Коммерческое здание',industrial:'Промышленное здание',civil_works:'Инженерное сооружение',other:'Другое' }
      : { house:'Casă individuală',multi_residential:'Bloc locativ',commercial:'Clădire comercială',industrial:'Clădire industrială',civil_works:'Construcție inginerească',other:'Altul' };
    const workLabels = locale === 'ru'
      ? { new:'Новое строительство',extension:'Расширение',reconstruction:'Реконструкция',repair:'Ремонт' }
      : { new:'Construcție nouă',extension:'Extindere',reconstruction:'Reconstrucție',repair:'Reparație' };
    const customerLabels = locale === 'ru'
      ? { private:'Физическое лицо',business:'Компания',public:'Публичный заказчик' }
      : { private:'Persoană fizică',business:'Companie',public:'Autoritate publică' };
    const statusLabels = locale === 'ru'
      ? { available:'есть',not_required:'не требуется',required_missing:'нет',unknown:'не определено',missing:'нет',concept:'концепция',execution:'рабочий',verified:'проверен' }
      : { available:'disponibil',not_required:'nu se cere',required_missing:'lipsește',unknown:'neclar',missing:'lipsește',concept:'concept',execution:'execuție',verified:'verificat' };
    const values: Array<[string, string]> = [
      [text.object, project.title || '—'],
      [text.location, project.location || '—'],
      [locale === 'ru' ? 'Тип / работы' : 'Tip / lucrări', `${objectLabels[project.objectType]} · ${workLabels[project.workType]}`],
      [locale === 'ru' ? 'Площадь / уровни' : 'Suprafață / niveluri', `${project.grossAreaM2 || '—'} m² · ${project.floors || '—'}`],
      [text.validity, `${project.quoteValidDays} ${text.days}`],
    ];
    const formatMilestone = (item: (typeof project.milestones)[number]) => {
      const mdl = grandTotalWithVat > 0 && item.paymentPct > 0
        ? ` · ${this.formatMoney(grandTotalWithVat * item.paymentPct / 100)}`
        : '';
      return `${item.name || '—'} ${item.paymentPct}%${mdl} / ${item.durationDays} ${text.days}`;
    };
    const details = project.milestones.slice(0, 3).map(formatMilestone).concat(project.milestones.length > 3 ? [`+${project.milestones.length - 3}`] : []).join(' · ');
    const documents = locale === 'ru'
      ? `Проект: ${statusLabels[project.documents.projectStatus]} · Геология: ${statusLabels[project.documents.geotechnicalStatus]} · Топосъёмка: ${statusLabels[project.documents.topographicStatus]} · Разрешение: ${statusLabels[project.documents.buildingPermitStatus]}`
      : `Proiect: ${statusLabels[project.documents.projectStatus]} · Geotehnic: ${statusLabels[project.documents.geotechnicalStatus]} · Topografie: ${statusLabels[project.documents.topographicStatus]} · Autorizație: ${statusLabels[project.documents.buildingPermitStatus]}`;
    const obligations = locale === 'ru'
      ? `Заказчик: ${customerLabels[project.customerType]} · Активных этапов: ${project.phaseCount} · Право на участок: ${project.documents.landRightsConfirmed ? 'да' : 'нет'} · Технадзор: ${project.documents.technicalSupervisorAssigned ? 'да' : 'нет'}`
      : `Beneficiar: ${customerLabels[project.customerType]} · Etape active: ${project.phaseCount} · Drept teren: ${project.documents.landRightsConfirmed ? 'da' : 'nu'} · Diriginte: ${project.documents.technicalSupervisorAssigned ? 'da' : 'nu'}`;
    const height = details ? 108 : 92;
    doc.lineWidth(0.7).roundedRect(PAGE.margin, y, PAGE.width, height, 10).fillAndStroke(COLOR.white, COLOR.line);
    const width = PAGE.width / values.length;
    values.forEach(([label, value], index) => {
      const x = PAGE.margin + index * width;
      doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(5.8).text(label.toUpperCase(), x + 10, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.1).text(this.clean(value), x + 10, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.3).text(this.clean(documents), PAGE.margin + 10, y + 49, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.3).text(this.clean(obligations), PAGE.margin + 10, y + 65, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    if (details) doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.3).text(this.clean(details), PAGE.margin + 10, y + 81, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    return y + height + 12;
  }

  private drawRoofProjectSummary(
    doc: PDFKit.PDFDocument,
    y: number,
    project: Extract<NonNullable<CalculationResult['projectSummary']>, { type: 'roof' }>,
    text: (typeof COPY)[Locale],
    locale: Locale,
  ): number {
    const workLabels = locale === 'ru'
      ? { new: 'Новая крыша', replacement: 'Полная замена', repair: 'Локальный ремонт' }
      : { new: 'Acoperiș nou', replacement: 'Înlocuire completă', repair: 'Reparație locală' };
    const systemLabels = locale === 'ru'
      ? { pitched: 'Скатная', flat: 'Плоская', mixed: 'Смешанная' }
      : { pitched: 'Înclinat', flat: 'Plat', mixed: 'Mixt' };
    const details = [
      ...project.milestones.slice(0, 3).map((milestone) => `${milestone.name || '—'} ${milestone.paymentPct}% / ${milestone.durationDays} ${text.days}`),
      ...(project.milestones.length > 3 ? [`+${project.milestones.length - 3}`] : []),
    ].join(' · ');
    const documentLabels = locale === 'ru'
      ? { available: 'есть', not_required: 'не требуется', required_missing: 'нет', unknown: 'не определено' }
      : { available: 'disponibil', not_required: 'nu se cere', required_missing: 'lipsește', unknown: 'neclar' };
    const documentLine = locale === 'ru'
      ? `Проект: ${documentLabels[project.documents.projectStatus]} · Разрешение: ${documentLabels[project.documents.permitStatus]} · Конструкция: ${documentLabels[project.documents.structuralAssessmentStatus]}`
      : `Proiect: ${documentLabels[project.documents.projectStatus]} · Autorizație: ${documentLabels[project.documents.permitStatus]} · Structură: ${documentLabels[project.documents.structuralAssessmentStatus]}`;
    const height = details ? 91 : 76;
    doc.lineWidth(0.7).roundedRect(PAGE.margin, y, PAGE.width, height, 10).fillAndStroke(COLOR.white, COLOR.line);
    const values: Array<[string, string]> = [
      [text.object, project.title || '—'],
      [text.location, project.location || '—'],
      [text.roofSystem, `${workLabels[project.workType]} · ${systemLabels[project.roofSystem]}`],
      [text.validity, `${project.quoteValidDays} ${text.days}`],
      [text.warranty, project.warrantyMonths ? `${project.warrantyMonths} ${text.months}` : '—'],
    ];
    const width = PAGE.width / values.length;
    values.forEach(([label, value], index) => {
      const x = PAGE.margin + index * width;
      doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(5.8).text(label.toUpperCase(), x + 10, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.3).text(this.clean(value), x + 10, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(documentLine), PAGE.margin + 10, y + 49, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    if (details) doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(details), PAGE.margin + 10, y + 66, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    return y + height + 12;
  }

  private drawWindowsDoorsProjectSummary(
    doc: PDFKit.PDFDocument,
    y: number,
    project: Extract<NonNullable<CalculationResult['projectSummary']>, { type: 'windows_doors' }>,
    text: (typeof COPY)[Locale],
    locale: Locale,
  ): number {
    const workLabels = locale === 'ru'
      ? { new: 'Новые изделия', replacement: 'Замена', repair: 'Ремонт' }
      : { new: 'Produse noi', replacement: 'Înlocuire', repair: 'Reparație' };
    const statusLabels = locale === 'ru'
      ? { available: 'есть', not_required: 'не требуется', required_missing: 'отсутствует', unknown: 'не определено' }
      : { available: 'disponibil', not_required: 'nu se cere', required_missing: 'lipsește', unknown: 'neclar' };
    const productLine = project.products.slice(0, 4).map((item) => `${item.name || '—'}: ${item.quantity} × ${item.widthMm}×${item.heightMm} mm`).join(' · ');
    const more = project.products.length > 4 ? ` · +${project.products.length - 4}` : '';
    const documents = locale === 'ru'
      ? `Обмер: ${statusLabels[project.documents.measurementStatus]} · Спецификация: ${statusLabels[project.documents.joinerySpecificationStatus]} · Монтаж: ${statusLabels[project.documents.installationMethodStatus]}`
      : `Releveu: ${statusLabels[project.documents.measurementStatus]} · Specificație: ${statusLabels[project.documents.joinerySpecificationStatus]} · Montaj: ${statusLabels[project.documents.installationMethodStatus]}`;
    const height = productLine ? 91 : 76;
    doc.lineWidth(0.7).roundedRect(PAGE.margin, y, PAGE.width, height, 10).fillAndStroke(COLOR.white, COLOR.line);
    const values: Array<[string, string]> = [
      [text.object, project.title || '—'],
      [text.location, project.location || '—'],
      [locale === 'ru' ? 'Сценарий' : 'Scenariu', workLabels[project.workType]],
      [locale === 'ru' ? 'Изделия / площадь' : 'Produse / suprafață', `${project.productCount} / ${project.totalAreaM2} m²`],
      [text.warranty, project.warrantyMonths ? `${project.warrantyMonths} ${text.months}` : '—'],
    ];
    const width = PAGE.width / values.length;
    values.forEach(([label, value], index) => {
      const x = PAGE.margin + index * width;
      doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(5.8).text(label.toUpperCase(), x + 10, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.3).text(this.clean(value), x + 10, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(documents), PAGE.margin + 10, y + 49, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    if (productLine) doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(productLine + more), PAGE.margin + 10, y + 66, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    return y + height + 12;
  }

  private drawSolarProjectSummary(
    doc: PDFKit.PDFDocument,
    y: number,
    project: Extract<NonNullable<CalculationResult['projectSummary']>, { type: 'solar' }>,
    text: (typeof COPY)[Locale],
    locale: Locale,
  ): number {
    const connectionLabels = locale === 'ru'
      ? { grid: 'Сетевая', hybrid: 'Гибридная', off_grid: 'Автономная' }
      : { grid: 'On-grid', hybrid: 'Hibridă', off_grid: 'Off-grid' };
    const architectureLabels = locale === 'ru'
      ? { string: 'Стринговая', string_optimizers: 'Стринговая + оптимизаторы', microinverter: 'Микроинверторы' }
      : { string: 'String', string_optimizers: 'String + optimizatoare', microinverter: 'Microinvertoare' };
    const statusLabels = locale === 'ru'
      ? { available: 'есть', submitted: 'подано', not_required: 'не требуется', required_missing: 'отсутствует', unknown: 'не определено' }
      : { available: 'disponibil', submitted: 'depus', not_required: 'nu se cere', required_missing: 'lipsește', unknown: 'neclar' };
    const documents = locale === 'ru'
      ? `Заявка DSO: ${statusLabels[project.documents.gridApplicationStatus]} · Условия подключения: ${statusLabels[project.documents.connectionNoticeStatus]} · Электропроект: ${statusLabels[project.documents.electricalProjectStatus]} · Ввод: ${statusLabels[project.documents.commissioningStatus]}`
      : `Cerere OSD: ${statusLabels[project.documents.gridApplicationStatus]} · Aviz racordare: ${statusLabels[project.documents.connectionNoticeStatus]} · Proiect electric: ${statusLabels[project.documents.electricalProjectStatus]} · Punere în funcțiune: ${statusLabels[project.documents.commissioningStatus]}`;
    const milestones = project.milestones.slice(0, 3)
      .map((item) => `${item.name || '—'} ${item.paymentPct}% / ${item.durationDays} ${text.days}`)
      .join(' · ');
    const more = project.milestones.length > 3 ? ` · +${project.milestones.length - 3}` : '';
    const height = milestones ? 91 : 76;
    doc.lineWidth(0.7).roundedRect(PAGE.margin, y, PAGE.width, height, 10).fillAndStroke(COLOR.white, COLOR.line);
    const values: Array<[string, string]> = [
      [text.object, project.title || '—'],
      [text.location, project.location || '—'],
      [locale === 'ru' ? 'Система' : 'Sistem', `${connectionLabels[project.connectionMode]} · ${architectureLabels[project.architecture]}`],
      ['DC / AC', `${project.dcPowerKwp} kWp / ${project.acPowerKw} kW`],
      [locale === 'ru' ? 'Панели / накопитель' : 'Panouri / stocare', `${project.panelCount} / ${project.batteryUsableKwh} kWh`],
    ];
    const width = PAGE.width / values.length;
    values.forEach(([label, value], index) => {
      const x = PAGE.margin + index * width;
      doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(5.8).text(label.toUpperCase(), x + 10, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.3).text(this.clean(value), x + 10, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(documents), PAGE.margin + 10, y + 49, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    if (milestones) doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(milestones + more), PAGE.margin + 10, y + 66, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    return y + height + 12;
  }

  private drawFacadeProjectSummary(
    doc: PDFKit.PDFDocument,
    y: number,
    project: Extract<NonNullable<CalculationResult['projectSummary']>, { type: 'facade' }>,
    text: (typeof COPY)[Locale],
    locale: Locale,
  ): number {
    const workLabels = locale === 'ru'
      ? { new: 'Утепление', renovation: 'Реконструкция', repair: 'Ремонт', painting: 'Покраска' }
      : { new: 'Izolare', renovation: 'Renovare', repair: 'Reparație', painting: 'Vopsire' };
    const height = 68;
    doc.lineWidth(0.7).roundedRect(PAGE.margin, y, PAGE.width, height, 10).fillAndStroke(COLOR.white, COLOR.line);
    const values: Array<[string, string]> = [
      [text.object, project.title || '—'],
      [text.location, project.location || '—'],
      [locale === 'ru' ? 'Работы' : 'Lucrări', workLabels[project.workType]],
      [locale === 'ru' ? 'Площадь' : 'Suprafață', `${project.netAreaM2} m² net / ${project.grossAreaM2} m² brut`],
      [locale === 'ru' ? 'Зоны' : 'Zone', String(project.zoneCount)],
    ];
    const width = PAGE.width / values.length;
    values.forEach(([label, value], index) => {
      const x = PAGE.margin + index * width;
      doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(5.8).text(label.toUpperCase(), x + 10, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.3).text(this.clean(value), x + 10, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    const handover = project.handoverIncluded
      ? (locale === 'ru' ? 'Приёмка включена' : 'Predare inclusă')
      : (locale === 'ru' ? 'Без отдельной приёмки' : 'Fără predare separată');
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(handover), PAGE.margin + 10, y + 50, { width: PAGE.width - 20, lineBreak: false, ellipsis: true });
    return y + height + 12;
  }

  private drawQuality(
    doc: PDFKit.PDFDocument,
    y: number,
    result: CalculationResult,
    text: (typeof COPY)[Locale],
  ): number {
    doc.lineWidth(0.7).roundedRect(PAGE.margin, y, PAGE.width, 42, 10).fillAndStroke(COLOR.white, COLOR.line);
    doc.fillColor(COLOR.body).font('SmetaBold').fontSize(7.5).text(text.completeness.toUpperCase(), PAGE.margin + 14, y + 11, { lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(9.5).text(`${result.quality.score}%`, PAGE.margin + PAGE.width - 57, y + 10, {
      width: 43, align: 'right', lineBreak: false,
    });
    doc.roundedRect(PAGE.margin + 14, y + 27, PAGE.width - 28, 4, 2).fill(COLOR.line);
    doc.roundedRect(PAGE.margin + 14, y + 27, (PAGE.width - 28) * (result.quality.score / 100), 4, 2).fill(COLOR.charcoal);
    return y + 54;
  }

  private drawTotalsOverview(
    doc: PDFKit.PDFDocument,
    y: number,
    result: CalculationResult,
    text: (typeof COPY)[Locale],
  ): number {
    doc.roundedRect(PAGE.margin, y, PAGE.width, 80, 14).fill(COLOR.charcoal);
    doc.fillColor('#BDBDBD').font('SmetaBold').fontSize(6.8).text(text.total.toUpperCase(), PAGE.margin + 18, y + 15, { lineBreak: false, characterSpacing: 0.7 });
    doc.fillColor(COLOR.white).font('SmetaBold').fontSize(22).text(this.formatMoney(result.totals.grandTotalWithVat), PAGE.margin + 18, y + 34, {
      width: 220,
      lineBreak: false,
    });
    const hasDetailedResources = result.resourceTotals.equipment > 0 || result.resourceTotals.subcontract > 0;
    const details: ReadonlyArray<readonly [string, number]> = hasDetailedResources ? [
      [text.labor, result.resourceTotals.labor],
      [text.material, result.resourceTotals.material],
      [text.equipment, result.resourceTotals.equipment],
      [text.subcontract, result.resourceTotals.subcontract],
    ] : [
      [text.labor, result.totals.laborTotal],
      [text.material, result.totals.materialTotal],
      [text.subtotal, result.totals.subtotal],
    ];
    const detailWidth = hasDetailedResources ? 61 : 78;
    const detailStart = hasDetailedResources ? 252 : 270;
    details.forEach(([label, value], index) => {
      const x = PAGE.margin + detailStart + index * detailWidth;
      doc.fillColor('#A3A3A3').font('SmetaRegular').fontSize(6.3).text(label, x, y + 22, { width: detailWidth - 7, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.white).font('SmetaBold').fontSize(7.8).text(this.formatMoney(value), x, y + 40, { width: detailWidth - 7, lineBreak: false, ellipsis: true });
    });
    return y + 96;
  }

  private sectionHeading(doc: PDFKit.PDFDocument, y: number, title: string): number {
    doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(6.5).text('01 / FORMA', PAGE.margin, y + 1, { characterSpacing: 0.7, lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(14).text(this.clean(title), PAGE.margin, y + 16, { lineBreak: false });
    doc.moveTo(PAGE.margin + 320, y + 24).lineTo(PAGE.margin + PAGE.width, y + 24).lineWidth(0.7).strokeColor(COLOR.line).stroke();
    return y + 47;
  }

  private drawStageHeading(
    doc: PDFKit.PDFDocument,
    y: number,
    index: number,
    stage: CalculationResult['stages'][number],
    text: (typeof COPY)[Locale],
  ): number {
    doc.lineWidth(0.7).roundedRect(PAGE.margin, y, PAGE.width, 38, 10).fillAndStroke(COLOR.white, COLOR.line);
    doc.roundedRect(PAGE.margin + 10, y + 8, 22, 22, 7).fill(COLOR.charcoal);
    doc.fillColor(COLOR.white).font('SmetaBold').fontSize(7.2).text(String(index).padStart(2, '0'), PAGE.margin + 11, y + 14, {
      width: 20,
      align: 'center',
      lineBreak: false,
    });
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(9.3).text(this.clean(stage.name), PAGE.margin + 42, y + 12, {
      width: 310,
      lineBreak: false,
      ellipsis: true,
    });
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(8.5).text(this.formatMoney(stage.total), PAGE.margin + 350, y + 12, {
      width: 150,
      align: 'right',
      lineBreak: false,
      ellipsis: true,
    });
    return y + 44;
  }

  private drawTableHeader(doc: PDFKit.PDFDocument, y: number, text: (typeof COPY)[Locale]): number {
    doc.roundedRect(PAGE.margin, y, PAGE.width, 25, 7).fill(COLOR.pale);
    const columns = [
      [PAGE.margin + 6, 22, '#'],
      [PAGE.margin + 28, 197, text.description],
      [PAGE.margin + 225, 66, text.qty],
      [PAGE.margin + 301, 96, text.unitPrice],
      [PAGE.margin + 397, 108, text.amount],
    ] as const;
    doc.fillColor(COLOR.body).font('SmetaBold').fontSize(6.5);
    columns.forEach(([x, width, label], index) => doc.text(this.clean(label).toUpperCase(), x, y + 9, {
      width,
      align: index > 1 ? 'right' : 'left',
      lineBreak: false,
    }));
    return y + 27;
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
    if (index % 2 === 1) doc.roundedRect(PAGE.margin, y + 1, PAGE.width, height - 2, 7).fill('#F7F7F7');
    doc.fillColor(COLOR.muted).font('SmetaRegular').fontSize(7.4).text(String(index + 1), PAGE.margin + 6, y + 9, { width: 18, lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaRegular').fontSize(8.2).text(this.clean(line.description), PAGE.margin + 28, y + 7, { width: 194, lineGap: 1 });
    doc.fillColor(line.kind === 'labor' ? COLOR.body : COLOR.amber).font('SmetaBold').fontSize(6.2).text(
      line.kind === 'labor' ? text.labor.toUpperCase() : text.material.toUpperCase(),
      PAGE.margin + 28,
      y + height - 10,
      { width: 120, lineBreak: false },
    );
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(7.6).text(`${this.formatQty(line.qty, locale)} ${this.formatUnit(line.unit, locale)}`, PAGE.margin + 225, y + 9, { width: 66, align: 'right', lineBreak: false });
    doc.text(this.formatMoney(line.unitPrice), PAGE.margin + 301, y + 9, { width: 90, align: 'right', lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaBold').text(this.formatMoney(line.lineTotal), PAGE.margin + 397, y + 9, { width: 102, align: 'right', lineBreak: false });
    doc.moveTo(PAGE.margin + 28, y + height).lineTo(PAGE.margin + PAGE.width, y + height).lineWidth(0.35).strokeColor(COLOR.line).stroke();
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
    const boxWidth = 276;
    const x = PAGE.margin + PAGE.width - boxWidth;
    doc.lineWidth(0.7).roundedRect(x, y, boxWidth, 18 + rows.length * 18 + 48, 12).fillAndStroke(COLOR.white, COLOR.line);
    doc.fillColor(COLOR.muted).font('SmetaBold').fontSize(6.8).text(text.subtotal.toUpperCase(), x + 15, y + 13, { width: boxWidth - 30, align: 'left', lineBreak: false, characterSpacing: 0.6 });
    y += 34;
    for (const [label, value] of rows) {
      doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(8).text(this.clean(label), x + 15, y, { width: 130, lineBreak: false });
      doc.fillColor(COLOR.ink).font('SmetaBold').text(this.formatMoney(value), x + 135, y, { width: boxWidth - 150, align: 'right', lineBreak: false });
      y += 18;
    }
    doc.roundedRect(x + 9, y + 3, boxWidth - 18, 38, 9).fill(COLOR.charcoal);
    doc.fillColor(COLOR.white).font('SmetaBold').fontSize(8.5).text(text.total, x + 22, y + 17, { width: 105, lineBreak: false });
    doc.fontSize(11).text(this.formatMoney(result.totals.grandTotalWithVat), x + 118, y + 15, { width: boxWidth - 140, align: 'right', lineBreak: false });
    return y + 51;
  }

  private drawWarnings(doc: PDFKit.PDFDocument, y: number, lines: string[], text: (typeof COPY)[Locale]): number {
    const heights = lines.map((line) => {
      doc.font('SmetaRegular').fontSize(7.7);
      return doc.heightOfString(this.clean(line), { width: PAGE.width - 34 }) + 7;
    });
    const height = 35 + heights.reduce((sum, item) => sum + item, 0);
    doc.roundedRect(PAGE.margin, y, PAGE.width, height, 12).fill(COLOR.amberTint);
    doc.rect(PAGE.margin, y, 4, height).fill(COLOR.amber);
    doc.fillColor(COLOR.amber).font('SmetaBold').fontSize(8).text(text.warnings.toUpperCase(), PAGE.margin + 14, y + 11, { lineBreak: false });
    let lineY = y + 30;
    lines.forEach((line, index) => {
      doc.circle(PAGE.margin + 18, lineY + 4, 2).fill(COLOR.amber);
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
      doc.moveTo(PAGE.margin, PAGE.footerY - 12).lineTo(PAGE.margin + PAGE.width, PAGE.footerY - 12).lineWidth(0.6).strokeColor(COLOR.line).stroke();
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

  private formatUnit(value: string, locale: Locale): string {
    const shared: Record<string, string> = { m2: 'm²', m3: 'm³', kW: 'kW', kWp: 'kWp' };
    const localized: Record<Locale, Record<string, string>> = {
      ru: { buc: 'шт.', ore: 'ч', zi: 'дн.', set: 'компл.', punct: 'точка' },
      ro: { buc: 'buc.', ore: 'ore', zi: 'zi', set: 'set', punct: 'punct' },
    };
    return this.clean(localized[locale][value] ?? shared[value] ?? value);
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
