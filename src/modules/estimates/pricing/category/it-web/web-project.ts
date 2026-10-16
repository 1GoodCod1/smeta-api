import type { BlueprintPricingRule } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import type { MeasurementMap } from '../../engine/pricing-engine.types';

export type WebProjectType = 'landing' | 'corporate' | 'catalog' | 'ecommerce' | 'webapp' | 'saas' | 'crm' | 'portal' | 'marketplace' | 'api' | 'other';
export type WebEngagement = 'new' | 'redesign' | 'migration' | 'extension' | 'audit' | 'support';
export type WebCustomerType = 'private' | 'business' | 'ngo' | 'public';
export type WebMarket = 'moldova' | 'international' | 'both';
export type WebLanguage = 'ro' | 'ru' | 'en' | 'other';
export type WebRole = 'analysis' | 'ux_ui' | 'frontend' | 'backend' | 'qa' | 'devops' | 'project_management' | 'content' | 'security' | 'training';
export type WebPricingMode = 'hours' | 'fixed';
export type WebPageType = 'landing' | 'content' | 'listing' | 'detail' | 'form' | 'dashboard' | 'admin' | 'checkout' | 'other';
export type WebFeatureType = 'authentication' | 'cms' | 'ecommerce' | 'user_portal' | 'localization' | 'seo_analytics' | 'migration' | 'other';
export type WebIntegrationType = 'payment' | 'delivery' | 'accounting' | 'crm' | 'email' | 'sms' | 'analytics' | 'government' | 'other';
export type WebCurrency = 'MDL' | 'EUR' | 'USD' | 'RON';
export type WebExpensePeriod = 'one_time' | 'month' | 'year';
export type WebExpenseType = 'hosting' | 'domain' | 'license' | 'api' | 'content' | 'payment_fee' | 'other';

export type WebEffort = Record<WebRole, number>;

export type WebScopeItem = {
  id: string;
  name: string;
  description: string;
  quantity: number;
  pricingMode: WebPricingMode;
  fixedPriceMdl: number;
  effort: WebEffort;
  acceptanceCriteria: string;
};

export type WebPage = WebScopeItem & { type: WebPageType; publicAccess: boolean; localized: boolean };
export type WebFeature = WebScopeItem & { type: WebFeatureType };
export type WebIntegration = WebScopeItem & {
  type: WebIntegrationType;
  provider: string;
  documentationAvailable: boolean;
  sandboxAvailable: boolean;
  webhookRequired: boolean;
  credentialsOwner: 'client' | 'provider' | 'unknown';
};
export type WebExpense = {
  id: string;
  type: WebExpenseType;
  name: string;
  supplier: string;
  currency: WebCurrency;
  amount: number;
  exchangeRate: number;
  saleAmountMdl: number;
  period: WebExpensePeriod;
  periodsIncluded: number;
  paidBy: 'client' | 'provider';
};
export type WebMilestone = { id: string; name: string; paymentPct: number; durationDays: number; acceptance: string };

export type WebProject = {
  version: 1;
  title: string;
  goal: string;
  type: WebProjectType;
  engagement: WebEngagement;
  customerType: WebCustomerType;
  market: WebMarket;
  primaryLanguage: WebLanguage;
  additionalLanguages: WebLanguage[];
  quoteValidDays: number;
  totalDurationDays: number;
  rates: Record<WebRole, number>;
  pages: WebPage[];
  features: WebFeature[];
  integrations: WebIntegration[];
  expenses: WebExpense[];
  milestones: WebMilestone[];
  contentOwner: 'client' | 'provider' | 'mixed' | 'unknown';
  designSource: 'new' | 'client' | 'template' | 'existing' | 'unknown';
  processesPersonalData: boolean;
  sensitiveData: boolean;
  childrenData: boolean;
  controllerDefined: boolean;
  legalBasisDefined: boolean;
  retentionDefined: boolean;
  processorsRecorded: boolean;
  internationalTransferReviewed: boolean;
  privacyPolicyIncluded: boolean;
  cookieConsentIncluded: boolean;
  paymentMethodConfirmed: boolean;
  sellerInfoConfirmed: boolean;
  termsIncluded: boolean;
  deliveryPolicyIncluded: boolean;
  returnPolicyIncluded: boolean;
  fiscalizationDecisionConfirmed: boolean;
  domainStatus: 'not_needed' | 'existing' | 'new' | 'unknown';
  domainRegistrant: 'client' | 'provider' | 'unknown';
  hostingOwner: 'client' | 'provider' | 'unknown';
  stagingIncluded: boolean;
  backupsIncluded: boolean;
  monitoringIncluded: boolean;
  sourceCodeTransferred: boolean;
  repositoryTransferred: boolean;
  credentialsTransferred: boolean;
  documentationDelivered: boolean;
  trainingDelivered: boolean;
  acceptanceConfirmed: boolean;
  warrantyDays: number;
  supportHours: number;
  supportRateMdl: number;
};

const PROJECT_TYPES = new Set<WebProjectType>(['landing','corporate','catalog','ecommerce','webapp','saas','crm','portal','marketplace','api','other']);
const ENGAGEMENTS = new Set<WebEngagement>(['new','redesign','migration','extension','audit','support']);
const CUSTOMER_TYPES = new Set<WebCustomerType>(['private','business','ngo','public']);
const MARKETS = new Set<WebMarket>(['moldova','international','both']);
const LANGUAGES = new Set<WebLanguage>(['ro','ru','en','other']);
const ROLES: WebRole[] = ['analysis','ux_ui','frontend','backend','qa','devops','project_management','content','security','training'];
const PAGE_TYPES = new Set<WebPageType>(['landing','content','listing','detail','form','dashboard','admin','checkout','other']);
const FEATURE_TYPES = new Set<WebFeatureType>(['authentication','cms','ecommerce','user_portal','localization','seo_analytics','migration','other']);
const INTEGRATION_TYPES = new Set<WebIntegrationType>(['payment','delivery','accounting','crm','email','sms','analytics','government','other']);
const CURRENCIES = new Set<WebCurrency>(['MDL','EUR','USD','RON']);
const EXPENSE_PERIODS = new Set<WebExpensePeriod>(['one_time','month','year']);
const EXPENSE_TYPES = new Set<WebExpenseType>(['hosting','domain','license','api','content','payment_fee','other']);

function record(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
function text(value: unknown, fallback = '', max = 500): string { return typeof value === 'string' ? value.trim().slice(0, max) || fallback : fallback; }
function number(value: unknown, max: number, fallback = 0): number { const parsed = typeof value === 'number' && Number.isFinite(value) ? value : fallback; return Math.round(Math.max(0, Math.min(max, parsed)) * 100) / 100; }
function integer(value: unknown, max: number, fallback = 0): number { return Math.round(number(value, max, fallback)); }
function bool(value: unknown): boolean { return value === true; }
function choice<T extends string>(value: unknown, allowed: ReadonlySet<T>, fallback: T): T { return typeof value === 'string' && allowed.has(value as T) ? value as T : fallback; }

function readEffort(value: unknown): WebEffort {
  const source = record(value);
  return Object.fromEntries(ROLES.map((role) => [role, number(source?.[role], 1_000_000)])) as WebEffort;
}

function readScope(value: unknown, index: number): WebScopeItem | null {
  const source = record(value); if (!source) return null;
  return {
    id: text(source.id, `scope-${index}`, 64), name: text(source.name, '', 120), description: text(source.description, '', 1000),
    quantity: number(source.quantity, 10_000, 1), pricingMode: source.pricingMode === 'fixed' ? 'fixed' : 'hours',
    fixedPriceMdl: number(source.fixedPriceMdl, 100_000_000), effort: readEffort(source.effort), acceptanceCriteria: text(source.acceptanceCriteria, '', 1000),
  };
}

export function readWebProject(value: unknown): WebProject | null {
  const source = record(value); if (!source || source.version !== 1) return null;
  const ratesSource = record(source.rates);
  const rates = Object.fromEntries(ROLES.map((role) => [role, number(ratesSource?.[role], 1_000_000)])) as Record<WebRole, number>;
  const pages = (Array.isArray(source.pages) ? source.pages : []).slice(0, 300).flatMap((raw, index) => {
    const base = readScope(raw, index); const item = record(raw); if (!base || !item) return [];
    return [{ ...base, type: choice(item.type, PAGE_TYPES, 'other'), publicAccess: item.publicAccess !== false, localized: bool(item.localized) }];
  });
  const features = (Array.isArray(source.features) ? source.features : []).slice(0, 500).flatMap((raw, index) => {
    const base = readScope(raw, index); const item = record(raw); return base && item ? [{ ...base, type: choice(item.type, FEATURE_TYPES, 'other') }] : [];
  });
  const integrations = (Array.isArray(source.integrations) ? source.integrations : []).slice(0, 300).flatMap((raw, index) => {
    const base = readScope(raw, index); const item = record(raw); if (!base || !item) return [];
    const credentialsOwner: WebIntegration['credentialsOwner'] = item.credentialsOwner === 'client' || item.credentialsOwner === 'provider' ? item.credentialsOwner : 'unknown';
    return [{ ...base, type: choice(item.type, INTEGRATION_TYPES, 'other'), provider: text(item.provider, '', 120), documentationAvailable: bool(item.documentationAvailable), sandboxAvailable: bool(item.sandboxAvailable), webhookRequired: bool(item.webhookRequired), credentialsOwner }];
  });
  const expenses = (Array.isArray(source.expenses) ? source.expenses : []).slice(0, 300).flatMap((raw, index) => {
    const item = record(raw); if (!item) return [];
    const currency = choice(item.currency, CURRENCIES, 'MDL');
    return [{ id: text(item.id, `expense-${index}`, 64), type: choice(item.type, EXPENSE_TYPES, 'other'), name: text(item.name, '', 160), supplier: text(item.supplier, '', 120), currency, amount: number(item.amount, 100_000_000), exchangeRate: number(item.exchangeRate, 10_000, currency === 'MDL' ? 1 : 0), saleAmountMdl: number(item.saleAmountMdl, 100_000_000), period: choice(item.period, EXPENSE_PERIODS, 'one_time'), periodsIncluded: integer(item.periodsIncluded, 120, 1), paidBy: item.paidBy === 'client' ? 'client' as const : 'provider' as const }];
  });
  const milestones = (Array.isArray(source.milestones) ? source.milestones : []).slice(0, 50).flatMap((raw, index) => {
    const item = record(raw); return item ? [{ id: text(item.id, `milestone-${index}`, 64), name: text(item.name, '', 120), paymentPct: number(item.paymentPct, 100), durationDays: integer(item.durationDays, 3650), acceptance: text(item.acceptance, '', 500) }] : [];
  });
  return {
    version: 1, title: text(source.title, '', 160), goal: text(source.goal, '', 1200), type: choice(source.type, PROJECT_TYPES, 'corporate'), engagement: choice(source.engagement, ENGAGEMENTS, 'new'), customerType: choice(source.customerType, CUSTOMER_TYPES, 'business'), market: choice(source.market, MARKETS, 'moldova'), primaryLanguage: choice(source.primaryLanguage, LANGUAGES, 'ro'), additionalLanguages: (Array.isArray(source.additionalLanguages) ? source.additionalLanguages : []).slice(0, 4).map((item) => choice(item, LANGUAGES, 'other')).filter((item, index, all) => item !== choice(source.primaryLanguage, LANGUAGES, 'ro') && all.indexOf(item) === index), quoteValidDays: integer(source.quoteValidDays, 365, 7), totalDurationDays: integer(source.totalDurationDays, 3650), rates,
    pages, features, integrations, expenses, milestones,
    contentOwner: source.contentOwner === 'client' || source.contentOwner === 'provider' || source.contentOwner === 'mixed' ? source.contentOwner : 'unknown', designSource: source.designSource === 'new' || source.designSource === 'client' || source.designSource === 'template' || source.designSource === 'existing' ? source.designSource : 'unknown',
    processesPersonalData: bool(source.processesPersonalData), sensitiveData: bool(source.sensitiveData), childrenData: bool(source.childrenData), controllerDefined: bool(source.controllerDefined), legalBasisDefined: bool(source.legalBasisDefined), retentionDefined: bool(source.retentionDefined), processorsRecorded: bool(source.processorsRecorded), internationalTransferReviewed: bool(source.internationalTransferReviewed), privacyPolicyIncluded: bool(source.privacyPolicyIncluded), cookieConsentIncluded: bool(source.cookieConsentIncluded), paymentMethodConfirmed: bool(source.paymentMethodConfirmed), sellerInfoConfirmed: bool(source.sellerInfoConfirmed), termsIncluded: bool(source.termsIncluded), deliveryPolicyIncluded: bool(source.deliveryPolicyIncluded), returnPolicyIncluded: bool(source.returnPolicyIncluded), fiscalizationDecisionConfirmed: bool(source.fiscalizationDecisionConfirmed),
    domainStatus: source.domainStatus === 'not_needed' || source.domainStatus === 'existing' || source.domainStatus === 'new' ? source.domainStatus : 'unknown', domainRegistrant: source.domainRegistrant === 'client' || source.domainRegistrant === 'provider' ? source.domainRegistrant : 'unknown', hostingOwner: source.hostingOwner === 'client' || source.hostingOwner === 'provider' ? source.hostingOwner : 'unknown', stagingIncluded: bool(source.stagingIncluded), backupsIncluded: bool(source.backupsIncluded), monitoringIncluded: bool(source.monitoringIncluded), sourceCodeTransferred: bool(source.sourceCodeTransferred), repositoryTransferred: bool(source.repositoryTransferred), credentialsTransferred: bool(source.credentialsTransferred), documentationDelivered: bool(source.documentationDelivered), trainingDelivered: bool(source.trainingDelivered), acceptanceConfirmed: bool(source.acceptanceConfirmed), warrantyDays: integer(source.warrantyDays, 3650), supportHours: number(source.supportHours, 1_000_000), supportRateMdl: number(source.supportRateMdl, 1_000_000),
  };
}

const ROLE_META: Record<WebRole, { stage: string; module: string; ro: string; ru: string }> = {
  analysis: { stage: 'analiza', module: 'discovery', ro: 'Analiză', ru: 'Анализ' }, ux_ui: { stage: 'ui', module: 'ui', ro: 'UX/UI', ru: 'UX/UI' }, frontend: { stage: 'frontend', module: 'frontend', ro: 'Frontend', ru: 'Frontend' }, backend: { stage: 'backend', module: 'backend', ro: 'Backend', ru: 'Backend' }, qa: { stage: 'calitate', module: 'quality', ro: 'QA', ru: 'QA' }, devops: { stage: 'publicare', module: 'deployment', ro: 'DevOps', ru: 'DevOps' }, project_management: { stage: 'management', module: 'project_management', ro: 'Management proiect', ru: 'Управление проектом' }, content: { stage: 'continut', module: 'content', ro: 'Conținut', ru: 'Контент' }, security: { stage: 'calitate', module: 'quality', ro: 'Securitate', ru: 'Безопасность' }, training: { stage: 'documentatie', module: 'documentation', ro: 'Instruire', ru: 'Обучение' },
};
const FEATURE_META: Record<WebFeatureType, { stage: string; module: string }> = { authentication: { stage: 'autentificare', module: 'authentication' }, cms: { stage: 'cms', module: 'cms' }, ecommerce: { stage: 'ecommerce', module: 'ecommerce' }, user_portal: { stage: 'portal', module: 'user_portal' }, localization: { stage: 'localizare', module: 'localization' }, seo_analytics: { stage: 'seo', module: 'seo_analytics' }, migration: { stage: 'migrare', module: 'migration' }, other: { stage: 'backend', module: 'backend' } };

function addScopePricing(measurements: MeasurementMap, rules: BlueprintPricingRule[], project: WebProject, item: WebScopeItem, prefix: { ro: string; ru: string }, fixed: { stage: string; module: string }, line: { value: number }): void {
  if (item.quantity <= 0) return;
  const add = (rule: BlueprintPricingRule, quantity: number) => { const key = `webProjectLine${line.value++}`; measurements[key] = quantity; rules.push({ ...rule, qtyKey: key, priceKey: `web-project#${key}` }); };
  const details = [item.description, item.acceptanceCriteria ? `acceptare: ${item.acceptanceCriteria}` : ''].filter(Boolean).join(' · ');
  const detailsRu = [item.description, item.acceptanceCriteria ? `приёмка: ${item.acceptanceCriteria}` : ''].filter(Boolean).join(' · ');
  if (item.pricingMode === 'fixed') {
    if (item.fixedPriceMdl > 0) add({ stageCode: fixed.stage, moduleKey: fixed.module, description: `${prefix.ro}: ${item.name || 'Poziție'}${details ? ` — ${details}` : ''}`, descriptionRu: `${prefix.ru}: ${item.name || 'Позиция'}${detailsRu ? ` — ${detailsRu}` : ''}`, unit: 'buc', qtyKey: '', unitPrice: item.fixedPriceMdl, kind: 'labor' }, item.quantity);
    return;
  }
  let firstRole = true;
  for (const role of ROLES) {
    const hours = item.effort[role] * item.quantity; const rate = project.rates[role]; if (hours <= 0) continue;
    const meta = ROLE_META[role]; add({ stageCode: meta.stage, moduleKey: meta.module, description: `${prefix.ro} ${item.name || 'poziție'} — ${meta.ro}${firstRole && details ? ` · ${details}` : ''}`, descriptionRu: `${prefix.ru} ${item.name || 'позиция'} — ${meta.ru}${firstRole && detailsRu ? ` · ${detailsRu}` : ''}`, unit: 'ore', qtyKey: '', unitPrice: rate, kind: 'labor' }, hours); firstRole = false;
  }
}

export function appendWebProjectPricing(measurements: MeasurementMap, rules: BlueprintPricingRule[], project: WebProject): BlueprintPricingRule[] {
  const next = [...rules]; const line = { value: 0 };
  for (const page of project.pages) addScopePricing(measurements, next, project, page, { ro: 'Pagină/ecran', ru: 'Страница/экран' }, { stage: 'frontend', module: 'frontend' }, line);
  for (const feature of project.features) { const meta = FEATURE_META[feature.type]; addScopePricing(measurements, next, project, feature, { ro: 'Funcție', ru: 'Функция' }, meta, line); }
  for (const integration of project.integrations) addScopePricing(measurements, next, project, integration, { ro: `Integrare ${integration.provider}`.trim(), ru: `Интеграция ${integration.provider}`.trim() }, { stage: 'integrari', module: 'integrations' }, line);
  const add = (rule: BlueprintPricingRule, quantity: number) => { const key = `webProjectLine${line.value++}`; measurements[key] = quantity; next.push({ ...rule, qtyKey: key, priceKey: `web-project#${key}` }); };
  for (const expense of project.expenses) {
    if (expense.paidBy === 'client' || expense.periodsIncluded <= 0) continue;
    const rate = expense.currency === 'MDL' ? 1 : expense.exchangeRate;
    const sale = expense.saleAmountMdl > 0 ? expense.saleAmountMdl : expense.amount * rate;
    if (sale <= 0) continue;
    const recurringRo = expense.period === 'month' ? ' / lună' : expense.period === 'year' ? ' / an' : '';
    const recurringRu = expense.period === 'month' ? ' / месяц' : expense.period === 'year' ? ' / год' : '';
    const module = expense.type === 'hosting' || expense.type === 'domain' ? 'deployment' : expense.type === 'content' ? 'content' : 'integrations';
    const stage = module === 'deployment' ? 'publicare' : module === 'content' ? 'continut' : 'integrari';
    const supplier = expense.supplier ? ` (${expense.supplier})` : '';
    add({ stageCode: stage, moduleKey: module, description: `${expense.name || 'Cost extern'}${supplier}${recurringRo}`, descriptionRu: `${expense.name || 'Внешний расход'}${supplier}${recurringRu}`, unit: 'buc', qtyKey: '', unitPrice: sale, kind: 'material' }, expense.periodsIncluded);
  }
  if (project.supportHours > 0) add({ stageCode: 'suport', moduleKey: 'support', description: 'Suport post-lansare', descriptionRu: 'Поддержка после запуска', unit: 'ore', qtyKey: '', unitPrice: project.supportRateMdl, kind: 'labor' }, project.supportHours);
  return next;
}

export function webProjectModules(project: WebProject): string[] {
  const modules = new Set<string>();
  const collect = (item: WebScopeItem, fixedModule: string) => { if (item.quantity <= 0) return; if (item.pricingMode === 'fixed') modules.add(fixedModule); else for (const role of ROLES) if (item.effort[role] > 0) modules.add(ROLE_META[role].module); };
  for (const page of project.pages) collect(page, 'frontend');
  for (const feature of project.features) collect(feature, FEATURE_META[feature.type].module);
  for (const integration of project.integrations) collect(integration, 'integrations');
  for (const expense of project.expenses) if (expense.paidBy === 'provider' && expense.periodsIncluded > 0) modules.add(expense.type === 'hosting' || expense.type === 'domain' ? 'deployment' : expense.type === 'content' ? 'content' : 'integrations');
  if (project.supportHours > 0) modules.add('support');
  return [...modules];
}
