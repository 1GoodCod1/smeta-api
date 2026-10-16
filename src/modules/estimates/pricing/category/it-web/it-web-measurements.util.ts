import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import { readWebProject } from './web-project';

const FIELDS_BY_MODULE = {
  discovery: ['discoveryHours', 'technicalSpecificationHours'],
  ux: ['wireframeScreenCount', 'prototypeFlowCount'],
  ui: ['uiScreenCount', 'designSystemComponentCount'],
  frontend: ['staticPageCount', 'dynamicScreenCount', 'interactiveComponentCount'],
  backend: ['apiEndpointCount', 'databaseEntityCount', 'businessRuleCount'],
  authentication: ['authFlowCount', 'roleCount'],
  cms: ['contentTypeCount', 'adminScreenCount'],
  ecommerce: ['productTypeCount', 'checkoutFlowCount', 'paymentGatewayCount', 'shippingMethodCount'],
  user_portal: ['accountScreenCount', 'dashboardCount', 'reportCount'],
  integrations: [
    'externalIntegrationCount',
    'webhookCount',
    'notificationTemplateCount',
    'thirdPartyLicensesCost',
  ],
  localization: ['additionalLanguageCount', 'localizedPageCount'],
  content: ['contentPageCount', 'productCardCount', 'contentProductionCost'],
  seo_analytics: ['seoPageCount', 'analyticsSetupCount'],
  quality: ['qaHours', 'automatedTestCount', 'securityReviewHours', 'accessibilityAuditHours'],
  deployment: ['environmentCount', 'cicdPipelineCount', 'releaseCount', 'hostingSetupCost'],
  migration: ['migrationHours', 'importTemplateCount'],
  documentation: ['documentationHours', 'trainingHours'],
  support: ['supportHours', 'monitoringSetupCount'],
  project_management: ['projectManagementHours'],
} as const;

function positiveNumber(
  record: Record<string, unknown> | null | undefined,
  key: string,
): number {
  const value = readNumber(record, key);
  return value != null && value > 0 ? value : 0;
}

function enabledModules(record: Record<string, unknown> | null | undefined): ReadonlySet<string> {
  const raw = record?.enabledWorkModules;
  return new Set(Array.isArray(raw) ? raw.filter((value): value is string => typeof value === 'string') : []);
}

export function deriveItWebMeasurements(
  _plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  // The structured builder owns the entire scope. Ignore stale legacy module
  // switches so an estimate cannot charge the same work twice.
  const enabled = readWebProject(diagnostic?.webProject)
    ? new Set<string>()
    : enabledModules(diagnostic);

  for (const [moduleKey, fieldKeys] of Object.entries(FIELDS_BY_MODULE)) {
    const active = enabled.has(moduleKey);
    for (const fieldKey of fieldKeys) {
      measurements[fieldKey] = active ? positiveNumber(diagnostic, fieldKey) : 0;
    }
  }

  return measurements;
}
