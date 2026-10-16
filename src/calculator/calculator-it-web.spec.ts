import { EstimatePricingEngine } from '../modules/estimates/pricing/pricing-engine.service';
import type { WebEffort, WebProject } from '../modules/estimates/pricing/category/it-web/web-project';
import { CalculatorService } from './calculator.service';

const effort = (values: Partial<WebEffort> = {}): WebEffort => ({
  analysis: 0, ux_ui: 0, frontend: 0, backend: 0, qa: 0, devops: 0,
  project_management: 0, content: 0, security: 0, training: 0, ...values,
});

function project(): WebProject {
  return {
    version: 1, title: 'Magazin test', goal: 'Vânzări online', type: 'corporate', engagement: 'new',
    customerType: 'business', market: 'moldova', primaryLanguage: 'ro', additionalLanguages: [],
    quoteValidDays: 7, totalDurationDays: 30,
    rates: { analysis: 0, ux_ui: 0, frontend: 400, backend: 0, qa: 0, devops: 0, project_management: 0, content: 0, security: 0, training: 0 },
    pages: [{ id: 'page-1', name: 'Catalog', description: '', quantity: 2, pricingMode: 'hours', fixedPriceMdl: 0, effort: effort({ frontend: 3 }), acceptanceCriteria: 'Lista se încarcă', type: 'listing', publicAccess: true, localized: false }],
    features: [{ id: 'feature-1', name: 'Administrare', description: '', quantity: 1, pricingMode: 'fixed', fixedPriceMdl: 5000, effort: effort(), acceptanceCriteria: 'CRUD verificat', type: 'cms' }],
    integrations: [{ id: 'integration-1', name: 'CRM', description: '', quantity: 1, pricingMode: 'fixed', fixedPriceMdl: 1000, effort: effort(), acceptanceCriteria: 'Sincronizare verificată', type: 'crm', provider: 'CRM Test', documentationAvailable: true, sandboxAvailable: true, webhookRequired: false, credentialsOwner: 'client' }],
    expenses: [
      { id: 'expense-1', type: 'hosting', name: 'Hosting', supplier: 'Host', currency: 'EUR', amount: 100, exchangeRate: 20, saleAmountMdl: 0, period: 'month', periodsIncluded: 12, paidBy: 'provider' },
      { id: 'expense-2', type: 'domain', name: 'Domeniu client', supplier: '', currency: 'MDL', amount: 999, exchangeRate: 1, saleAmountMdl: 0, period: 'year', periodsIncluded: 1, paidBy: 'client' },
    ],
    milestones: [{ id: 'milestone-1', name: 'Livrare', paymentPct: 100, durationDays: 30, acceptance: 'Proces verbal' }],
    contentOwner: 'client', designSource: 'new', processesPersonalData: false, sensitiveData: false, childrenData: false,
    controllerDefined: false, legalBasisDefined: false, retentionDefined: false, processorsRecorded: false, internationalTransferReviewed: false,
    privacyPolicyIncluded: false, cookieConsentIncluded: false, paymentMethodConfirmed: false, sellerInfoConfirmed: false, termsIncluded: false, deliveryPolicyIncluded: false,
    returnPolicyIncluded: false, fiscalizationDecisionConfirmed: false, domainStatus: 'existing', domainRegistrant: 'client', hostingOwner: 'client',
    stagingIncluded: true, backupsIncluded: true, monitoringIncluded: true, sourceCodeTransferred: true, repositoryTransferred: true,
    credentialsTransferred: true, documentationDelivered: true, trainingDelivered: false, acceptanceConfirmed: true,
    warrantyDays: 30, supportHours: 2, supportRateMdl: 300,
  };
}

describe('CalculatorService structured web projects', () => {
  it('calculates role hours, fixed scope, recurring costs and support without double margin', () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const input = project();
    const result = calculator.calculate({
      categorySlug: 'it-web', locale: 'ru',
      diagnostic: { webProject: input, enabledWorkModules: ['frontend'], staticPageCount: 100, customDurationDays: 99 },
      unitPrices: {}, marginPct: 40, riskReservePct: 0, vatRate: 0,
    });

    expect(result.assumptions.marginPct).toBe(0);
    expect(result.durationDays).toBe(30);
    expect(result.totals.laborTotal).toBe(9000);
    expect(result.totals.materialTotal).toBe(24000);
    expect(result.totals.grandTotal).toBe(33000);
    expect(result.pricing.complete).toBe(true);
    expect(result.stages.flatMap((stage) => stage.lines).some((line) => line.qty === 100)).toBe(false);
    expect(result.stages.flatMap((stage) => stage.lines).map((line) => line.description)).toEqual(expect.arrayContaining([
      expect.stringContaining('Catalog'), expect.stringContaining('Administrare'), expect.stringContaining('Hosting'),
    ]));
  });

  it('warns about incomplete ecommerce, privacy, ownership, schedule and prices', () => {
    const calculator = new CalculatorService(new EstimatePricingEngine());
    const input = project();
    input.type = 'ecommerce'; input.totalDurationDays = 0; input.backupsIncluded = false;
    input.domainRegistrant = 'provider'; input.processesPersonalData = true;
    input.pages[0].acceptanceCriteria = ''; input.rates.frontend = 0;
    input.milestones[0].paymentPct = 50;
    input.expenses[0].exchangeRate = 0;
    const result = calculator.calculate({ categorySlug: 'it-web', locale: 'ru', diagnostic: { webProject: input }, unitPrices: {} });

    expect(result.pricing.complete).toBe(false);
    expect(result.warnings.map((warning) => warning.key)).toEqual(expect.arrayContaining([
      'webRoleRateMissing', 'webAcceptanceMissing', 'webEcommercePaymentMissing', 'webEcommerceLegalMissing',
      'webPrivacyIncomplete', 'webDomainOwnershipRisk', 'webBackupMissing', 'webScheduleMissing',
      'webMilestonePercentMismatch', 'webForeignRateMissing',
    ]));
  });
});
