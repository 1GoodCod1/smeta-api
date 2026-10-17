import { CalculatorService } from '../calculator/calculator.service';
import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import { EstimatePdfService } from './estimate-pdf.service';

describe('EstimatePdfService', () => {
  it('builds a real PDF with Cyrillic-ready embedded fonts', async () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const category = calculator.getCategory('constructii', 'ru');
    expect(category).not.toBeNull();

    const result = calculator.calculate({
      categorySlug: 'constructii',
      locale: 'ru',
      diagnostic: { ...category!.defaults, materialIncluded: true },
      plan2d: { rooms: [], points: [] },
      marginPct: 12,
      riskReservePct: 5,
      vatRate: 20,
      accessDifficulty: 'easy',
      urgency: 'normal',
      siteFloor: 0,
    });

    const logo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGP8EKTPwMDAxAAGABI3AXUK+U74AAAAAElFTkSuQmCC', 'base64');
    const pdf = await new EstimatePdfService().build(result, 'ru', { companyName: 'Test Company', logo }, 'Бизнес-центр Nord');

    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(20_000);
    expect(pdf.toString('latin1')).toContain('/Type /Page');
  });

  it('renders every public category without corrupt output', async () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const pdfService = new EstimatePdfService();

    for (const summary of calculator.listCategories('ru')) {
      const category = calculator.getCategory(summary.slug, 'ru');
      expect(category).not.toBeNull();
      const result = calculator.calculate({
        categorySlug: summary.slug,
        locale: 'ru',
        diagnostic: { ...category!.defaults, materialIncluded: true },
        plan2d: { rooms: [], points: [] },
      });

      const pdf = await pdfService.build(result, 'ru');
      expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(pdf.length).toBeGreaterThan(15_000);
    }
  });

  it('renders structured construction metadata and milestones', async () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const constructionProject = {
      version:1 as const,title:'Casă Nord',location:'Chișinău',objectType:'house',workType:'new',customerType:'private',grossAreaM2:140,floors:2,quoteValidDays:14,totalDurationDays:60,
      projectStatus:'verified',geotechnicalStatus:'available',topographicStatus:'available',urbanismCertificateStatus:'available',buildingPermitStatus:'available',landRightsConfirmed:true,technicalSupervisorAssigned:true,responsibleTechnicalExecutorAssigned:true,authorSupervisionIncluded:true,healthSafetyPlanIncluded:true,technicalBookIncluded:true,hiddenWorksRecordsIncluded:true,materialCertificatesIncluded:true,receptionAtCompletionIncluded:true,finalReceptionIncluded:true,
      phases:[{id:'foundation',type:'foundations',name:'Fundații',notes:'',durationDays:60,items:[{id:'concrete',name:'Beton',resourceType:'material',unit:'m3',quantity:12,reservePct:5,unitPriceMdl:2100,description:'C25/30',acceptanceCriteria:'Proces-verbal',quantitySource:'drawings',priceSource:'supplier_offer',supplier:'Furnizor',quoteDate:'2026-10-01',sourceCurrency:'MDL',sourceUnitPrice:2100,sourceExchangeRate:1}]}],
      milestones:[{id:'payment',name:'Predare',paymentPct:100,durationDays:60,acceptance:'Proces-verbal'}],
    };
    const result = calculator.calculate({categorySlug:'constructii',locale:'ru',diagnostic:{constructionProject},unitPrices:{}});
    expect(result.projectSummary).toMatchObject({type:'construction',title:'Casă Nord',phaseCount:1});
    const pdf = await new EstimatePdfService().build(result, 'ru');
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(20_000);
  });
});
