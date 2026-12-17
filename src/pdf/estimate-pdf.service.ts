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
  ink: '#16181C',
  body: '#3E444D',
  muted: '#6B717B',
  line: '#E3E6EA',
  rule: '#16181C',
  pale: '#F6F7F9',
  paper: '#FFFFFF',
  pen: '#2545D6',
  penSoft: '#EEF1FD',
  amber: '#A66B25',
  amberTint: '#FFF6EA',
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
    contractor: 'Исполнитель',
    client: 'Заказчик',
    signature: 'подпись',
    section: 'Раздел',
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
    ready: 'Pregătit',
    review: 'Necesită verificare',
    draft: 'Schiță',
    works: 'Lucrări și materiale',
    description: 'Denumire',
    qty: 'Cantitate',
    unitPrice: 'Preț',
    amount: 'Suma',
    labor: 'Manoperă',
    material: 'Material',
    equipment: 'Utilaj',
    subcontract: 'Subcontract',
    subtotal: 'Subtotal',
    reserve: 'Rezervă',
    margin: 'Marjă',
    vat: 'TVA',
    total: 'Total de plată',
    warnings: 'Elemente de verificat',
    missing: 'Date lipsă',
    object: 'Obiect',
    location: 'Adresă',
    roofSystem: 'Sistem',
    validity: 'Ofertă',
    warranty: 'Garanție',
    months: 'luni',
    generated: 'Generat în FORMA. Cantitățile sunt calculate, prețurile sunt indicate de devizier.',
    page: 'Pagina',
    contractor: 'Executant',
    client: 'Beneficiar',
    signature: 'semnătura',
    section: 'Secțiunea',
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

    const fontPath = (name: string) => path.join(process.cwd(), 'assets', 'fonts', name);
    doc.registerFont('SmetaRegular', fontPath('IBMPlexSans-Regular.ttf'));
    doc.registerFont('SmetaBold', fontPath('IBMPlexSans-SemiBold.ttf'));
    doc.registerFont('SmetaTitle', fontPath('IBMPlexSans-Bold.ttf'));
    doc.registerFont('SmetaMono', fontPath('IBMPlexMono-Regular.ttf'));
    doc.registerFont('SmetaMonoMedium', fontPath('IBMPlexMono-Medium.ttf'));
    doc.registerFont('SmetaPen', fontPath('Caveat-Variable.ttf'));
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

    y = this.ensureSpace(doc, y + 14, 92, result.category.name, brandName);
    this.drawSignatures(doc, y, text, branding.companyName ? brandName : '');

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

    if (branding.logo) {
      try {
        doc.image(branding.logo, x, y, {
          fit: [30, 30],
          align: 'center',
          valign: 'center',
        });
      } catch {
        this.drawDefaultBrandMark(doc);
      }
    } else {
      this.drawDefaultBrandMark(doc);
    }
    doc.fillColor(COLOR.ink).font('SmetaTitle');
    const brandSize = this.fitFont(doc, brandName, 13, 9, 230);
    doc.fontSize(brandSize).text(brandName, x + 42, y + 1, {
      width: 230,
      lineBreak: false,
      ellipsis: true,
    });
    doc.fillColor(COLOR.muted).font('SmetaRegular').fontSize(7.4).text(text.title, x + 42, y + 18, {
      width: 230,
      lineBreak: false,
    });

    doc.fillColor(COLOR.body).font('SmetaMono').fontSize(7);
    doc.text(`${text.document.toUpperCase()} ${documentNumber}`, x + 280, y + 3, { width: width - 280, align: 'right', lineBreak: false });
    doc.text(`${text.date.toUpperCase()} ${this.formatDate(now, locale)}`, x + 280, y + 16, { width: width - 280, align: 'right', lineBreak: false });

    doc.moveTo(x, y + 44).lineTo(x + width, y + 44).lineWidth(1.2).strokeColor(COLOR.rule).stroke();

    doc.fillColor(COLOR.ink).font('SmetaTitle');
    const size = this.fitFont(doc, estimateTitle, 26, 16, 372);
    doc.fontSize(size).text(estimateTitle, x, y + 62, { width: 376, lineBreak: false, ellipsis: true });

    const status = text[result.quality.status];
    const statusColor = result.quality.status === 'ready'
      ? COLOR.pen
      : result.quality.status === 'review'
        ? COLOR.amber
        : COLOR.muted;
    doc.font('SmetaMonoMedium').fontSize(6.8);
    const label = status.toUpperCase();
    const badgeWidth = Math.min(130, doc.widthOfString(label) + 30);
    const badgeX = x + width - badgeWidth;
    doc.lineWidth(0.9).roundedRect(badgeX, y + 64, badgeWidth, 22, 4).stroke(statusColor);
    doc.circle(badgeX + 11, y + 75, 2.6).fill(statusColor);
    doc.fillColor(statusColor).text(label, badgeX + 18, y + 71.5, {
      width: badgeWidth - 24,
      lineBreak: false,
      ellipsis: true,
    });
    return y + 108;
  }

  private drawDefaultBrandMark(doc: PDFKit.PDFDocument): void {
    doc.save();
    doc.roundedRect(PAGE.margin, PAGE.margin, 30, 30, 4).fill(COLOR.ink);
    doc.fillColor(COLOR.white).font('SmetaTitle').fontSize(19).text('f', PAGE.margin, PAGE.margin + 2.5, {
      width: 30,
      align: 'center',
      lineBreak: false,
    });
    doc.restore();
  }

  private drawContinuationHeader(doc: PDFKit.PDFDocument, categoryName: string, brandName: string): void {
    this.drawPageBackground(doc, false);
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(8.6).text(brandName, PAGE.margin, 36, {
      width: 220,
      lineBreak: false,
      ellipsis: true,
    });
    doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(7).text(this.clean(categoryName).toUpperCase(), PAGE.margin + 230, 37.5, {
      width: PAGE.width - 230,
      align: 'right',
      lineBreak: false,
      ellipsis: true,
    });
    doc.moveTo(PAGE.margin, 54).lineTo(PAGE.margin + PAGE.width, 54).lineWidth(0.8).strokeColor(COLOR.rule).stroke();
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
      doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(6.2).text(this.clean(item[0]).toUpperCase(), x, y + 10, {
        width: width - 8,
        lineBreak: false,
      });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(9).text(this.clean(item[1]), x, y + 24, {
        width: width - 8,
        lineBreak: false,
        ellipsis: true,
      });
    }
    doc.moveTo(PAGE.margin, y + 46).lineTo(PAGE.margin + PAGE.width, y + 46).lineWidth(0.5).strokeColor(COLOR.line).stroke();
    return y + 58;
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
    this.drawPanel(doc, y, height);
    const width = PAGE.width / values.length;
    values.forEach(([label, value], index) => {
      const x = PAGE.margin + index * width;
      doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(5.8).text(label.toUpperCase(), x, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.1).text(this.clean(value), x, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.3).text(this.clean(documents), PAGE.margin, y + 49, { width: PAGE.width, lineBreak: false, ellipsis: true });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.3).text(this.clean(obligations), PAGE.margin, y + 65, { width: PAGE.width, lineBreak: false, ellipsis: true });
    if (details) doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.3).text(this.clean(details), PAGE.margin, y + 81, { width: PAGE.width, lineBreak: false, ellipsis: true });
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
    this.drawPanel(doc, y, height);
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
      doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(5.8).text(label.toUpperCase(), x, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.3).text(this.clean(value), x, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(documentLine), PAGE.margin, y + 49, { width: PAGE.width, lineBreak: false, ellipsis: true });
    if (details) doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(details), PAGE.margin, y + 66, { width: PAGE.width, lineBreak: false, ellipsis: true });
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
    this.drawPanel(doc, y, height);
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
      doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(5.8).text(label.toUpperCase(), x, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.3).text(this.clean(value), x, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(documents), PAGE.margin, y + 49, { width: PAGE.width, lineBreak: false, ellipsis: true });
    if (productLine) doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(productLine + more), PAGE.margin, y + 66, { width: PAGE.width, lineBreak: false, ellipsis: true });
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
    this.drawPanel(doc, y, height);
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
      doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(5.8).text(label.toUpperCase(), x, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.3).text(this.clean(value), x, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(documents), PAGE.margin, y + 49, { width: PAGE.width, lineBreak: false, ellipsis: true });
    if (milestones) doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(milestones + more), PAGE.margin, y + 66, { width: PAGE.width, lineBreak: false, ellipsis: true });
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
    this.drawPanel(doc, y, height);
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
      doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(5.8).text(label.toUpperCase(), x, y + 12, { width: width - 20, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.3).text(this.clean(value), x, y + 30, { width: width - 20, lineBreak: false, ellipsis: true });
    });
    const handover = project.handoverIncluded
      ? (locale === 'ru' ? 'Приёмка включена' : 'Predare inclusă')
      : (locale === 'ru' ? 'Без отдельной приёмки' : 'Fără predare separată');
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(6.5).text(this.clean(handover), PAGE.margin, y + 50, { width: PAGE.width, lineBreak: false, ellipsis: true });
    return y + height + 12;
  }

  private drawQuality(
    doc: PDFKit.PDFDocument,
    y: number,
    result: CalculationResult,
    text: (typeof COPY)[Locale],
  ): number {
    doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(6.4).text(text.completeness.toUpperCase(), PAGE.margin, y + 4, { lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaMonoMedium').fontSize(8).text(`${result.quality.score}%`, PAGE.margin + PAGE.width - 60, y + 3, {
      width: 60, align: 'right', lineBreak: false,
    });
    doc.rect(PAGE.margin, y + 18, PAGE.width, 1.6).fill(COLOR.line);
    doc.rect(PAGE.margin, y + 18, PAGE.width * (result.quality.score / 100), 1.6).fill(COLOR.pen);
    return y + 34;
  }

  private drawTotalsOverview(
    doc: PDFKit.PDFDocument,
    y: number,
    result: CalculationResult,
    text: (typeof COPY)[Locale],
  ): number {
    doc.moveTo(PAGE.margin, y).lineTo(PAGE.margin + PAGE.width, y).lineWidth(1.2).strokeColor(COLOR.rule).stroke();
    doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(6.6).text(text.total.toUpperCase(), PAGE.margin, y + 14, { lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaTitle').fontSize(22).text(this.formatMoney(result.totals.grandTotalWithVat), PAGE.margin, y + 30, {
      width: 240,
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
      doc.fillColor(COLOR.muted).font('SmetaRegular').fontSize(6.4).text(label, x, y + 22, { width: detailWidth - 7, lineBreak: false, ellipsis: true });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(7.8).text(this.formatMoney(value), x, y + 38, { width: detailWidth - 7, lineBreak: false, ellipsis: true });
    });
    doc.moveTo(PAGE.margin, y + 68).lineTo(PAGE.margin + PAGE.width, y + 68).lineWidth(0.5).strokeColor(COLOR.line).stroke();
    return y + 84;
  }

  private sectionHeading(doc: PDFKit.PDFDocument, y: number, title: string): number {
    doc.fillColor(COLOR.pen).font('SmetaMonoMedium').fontSize(6.6).text('01', PAGE.margin, y + 2, { lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaTitle').fontSize(13).text(this.clean(title), PAGE.margin, y + 13, { lineBreak: false });
    return y + 40;
  }

  private drawStageHeading(
    doc: PDFKit.PDFDocument,
    y: number,
    index: number,
    stage: CalculationResult['stages'][number],
    text: (typeof COPY)[Locale],
  ): number {
    doc.fillColor(COLOR.pen).font('SmetaMonoMedium').fontSize(8).text(`${index}.`, PAGE.margin, y + 7, {
      width: 24,
      lineBreak: false,
    });
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(10).text(this.clean(stage.name), PAGE.margin + 28, y + 5.5, {
      width: 330,
      lineBreak: false,
      ellipsis: true,
    });
    doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(9).text(this.formatMoney(stage.total), PAGE.margin + 350, y + 6.5, {
      width: PAGE.width - 350,
      align: 'right',
      lineBreak: false,
      ellipsis: true,
    });
    doc.moveTo(PAGE.margin, y + 24).lineTo(PAGE.margin + PAGE.width, y + 24).lineWidth(0.9).strokeColor(COLOR.rule).stroke();
    return y + 28;
  }

  private drawTableHeader(doc: PDFKit.PDFDocument, y: number, text: (typeof COPY)[Locale]): number {
    const columns = [
      [PAGE.margin + 6, 22, '#'],
      [PAGE.margin + 28, 197, text.description],
      [PAGE.margin + 225, 66, text.qty],
      [PAGE.margin + 301, 96, text.unitPrice],
      [PAGE.margin + 397, 114, text.amount],
    ] as const;
    doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(6);
    columns.forEach(([x, width, label], index) => doc.text(this.clean(label).toUpperCase(), x, y + 6, {
      width,
      align: index > 1 ? 'right' : 'left',
      lineBreak: false,
    }));
    doc.moveTo(PAGE.margin, y + 20).lineTo(PAGE.margin + PAGE.width, y + 20).lineWidth(0.5).strokeColor(COLOR.line).stroke();
    return y + 21;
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
    doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(7).text(String(index + 1).padStart(2, '0'), PAGE.margin + 6, y + 9, { width: 20, lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaRegular').fontSize(8.2).text(this.clean(line.description), PAGE.margin + 28, y + 7, { width: 194, lineGap: 1 });
    doc.fillColor(line.kind === 'labor' ? COLOR.muted : COLOR.pen).font('SmetaMono').fontSize(5.8).text(
      line.kind === 'labor' ? text.labor.toUpperCase() : text.material.toUpperCase(),
      PAGE.margin + 28,
      y + height - 10,
      { width: 120, lineBreak: false },
    );
    doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(7.6).text(`${this.formatQty(line.qty, locale)} ${this.formatUnit(line.unit, locale)}`, PAGE.margin + 225, y + 9, { width: 66, align: 'right', lineBreak: false });
    doc.text(this.formatMoney(line.unitPrice), PAGE.margin + 301, y + 9, { width: 96, align: 'right', lineBreak: false });
    doc.fillColor(COLOR.ink).font('SmetaBold').text(this.formatMoney(line.lineTotal), PAGE.margin + 397, y + 9, { width: 114, align: 'right', lineBreak: false });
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
    const boxWidth = 276;
    const x = PAGE.margin + PAGE.width - boxWidth;
    doc.moveTo(x, y).lineTo(x + boxWidth, y).lineWidth(1.2).strokeColor(COLOR.rule).stroke();
    doc.fillColor(COLOR.muted).font('SmetaMono').fontSize(6.4).text(text.subtotal.toUpperCase(), x, y + 10, { width: boxWidth, align: 'left', lineBreak: false });
    y += 28;
    for (const [label, value] of rows) {
      doc.fillColor(COLOR.body).font('SmetaRegular').fontSize(8).text(this.clean(label), x, y, { width: 140, lineBreak: false });
      doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(8).text(this.formatMoney(value), x + 130, y, { width: boxWidth - 130, align: 'right', lineBreak: false });
      y += 18;
    }
    doc.moveTo(x, y + 2).lineTo(x + boxWidth, y + 2).lineWidth(0.9).strokeColor(COLOR.rule).stroke();
    doc.fillColor(COLOR.ink).font('SmetaTitle').fontSize(9.5).text(text.total, x, y + 14, { width: 120, lineBreak: false });
    const totalLabel = this.formatMoney(result.totals.grandTotalWithVat);
    doc.font('SmetaTitle').fontSize(14).text(totalLabel, x + 110, y + 11, { width: boxWidth - 110, align: 'right', lineBreak: false });
    const totalWidth = Math.min(boxWidth - 110, doc.widthOfString(totalLabel));
    const underlineX = x + boxWidth - totalWidth;
    doc.moveTo(underlineX, y + 31).lineTo(x + boxWidth, y + 31).lineWidth(0.9).strokeColor(COLOR.pen).stroke();
    doc.moveTo(underlineX, y + 34).lineTo(x + boxWidth, y + 34).lineWidth(0.9).strokeColor(COLOR.pen).stroke();
    return y + 46;
  }

  private drawSignatures(doc: PDFKit.PDFDocument, y: number, text: (typeof COPY)[Locale], contractorName: string): number {
    const columnWidth = (PAGE.width - 40) / 2;
    const lineY = y + 52;
    const columns: Array<[string, string]> = [
      [text.contractor, contractorName],
      [text.client, ''],
    ];
    columns.forEach(([label, name], index) => {
      const x = PAGE.margin + index * (columnWidth + 40);
      if (name) {
        doc.fillColor(COLOR.ink).font('SmetaBold').fontSize(8).text(this.clean(name), x, lineY - 16, { width: columnWidth, lineBreak: false, ellipsis: true });
      }
      doc.moveTo(x, lineY).lineTo(x + columnWidth, lineY).lineWidth(0.8).strokeColor(COLOR.rule).stroke();
      doc.fillColor(COLOR.muted).font('SmetaRegular').fontSize(7).text(`${label} · ${text.signature}`, x, lineY + 6, { width: columnWidth, lineBreak: false });
    });
    return lineY + 24;
  }

  private drawWarnings(doc: PDFKit.PDFDocument, y: number, lines: string[], text: (typeof COPY)[Locale]): number {
    const heights = lines.map((line) => {
      doc.font('SmetaRegular').fontSize(7.7);
      return doc.heightOfString(this.clean(line), { width: PAGE.width - 34 }) + 7;
    });
    const height = 35 + heights.reduce((sum, item) => sum + item, 0);
    doc.rect(PAGE.margin, y, PAGE.width, height).fill(COLOR.amberTint);
    doc.moveTo(PAGE.margin, y).lineTo(PAGE.margin + PAGE.width, y).lineWidth(1).strokeColor(COLOR.amber).stroke();
    doc.fillColor(COLOR.amber).font('SmetaMonoMedium').fontSize(7).text(text.warnings.toUpperCase(), PAGE.margin + 14, y + 12, { lineBreak: false });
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
      doc.moveTo(PAGE.margin, PAGE.footerY - 12).lineTo(PAGE.margin + PAGE.width, PAGE.footerY - 12).lineWidth(0.5).strokeColor(COLOR.line).stroke();
      doc.fillColor(COLOR.muted).font('SmetaRegular').fontSize(6.6).text(this.clean(note), PAGE.margin, PAGE.footerY, {
        width: PAGE.width - 100,
        lineBreak: false,
        ellipsis: true,
      });
      doc.font('SmetaMono').fontSize(6.4).text(`${pageLabel.toUpperCase()} ${index - range.start + 1} / ${range.count}`, PAGE.margin + PAGE.width - 95, PAGE.footerY, {
        width: 95,
        align: 'right',
        lineBreak: false,
      });
      doc.page.margins.bottom = bottom;
    }
  }

  private drawPanel(doc: PDFKit.PDFDocument, y: number, height: number): void {
    doc.moveTo(PAGE.margin, y).lineTo(PAGE.margin + PAGE.width, y).lineWidth(0.9).strokeColor(COLOR.rule).stroke();
    doc.moveTo(PAGE.margin, y + height).lineTo(PAGE.margin + PAGE.width, y + height).lineWidth(0.5).strokeColor(COLOR.line).stroke();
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
