import type { EstimateBlueprintConfig } from '../../../../../../prisma/estimates/estimate-blueprint-config.types';
import { itWebBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/it-web.blueprint';
import { EstimatePricingEngine } from '../../pricing-engine.service';
import { deriveItWebMeasurements } from './it-web-measurements.util';

describe('sites and software measurements (it-web)', () => {
  it('starts empty and never invents pages, QA hours, analysis or software modules', () => {
    const result = deriveItWebMeasurements(null, {}, {});

    expect(result).toMatchObject({
      discoveryHours: 0,
      technicalSpecificationHours: 0,
      wireframeScreenCount: 0,
      uiScreenCount: 0,
      staticPageCount: 0,
      dynamicScreenCount: 0,
      apiEndpointCount: 0,
      qaHours: 0,
      trainingHours: 0,
      thirdPartyLicensesCost: 0,
      hostingSetupCost: 0,
      contentProductionCost: 0,
    });
  });

  it('copies exact quantities only for explicitly selected modules', () => {
    const result = deriveItWebMeasurements(
      null,
      {
        enabledWorkModules: [
          'discovery',
          'ux',
          'ui',
          'frontend',
          'backend',
          'authentication',
          'ecommerce',
          'integrations',
          'quality',
          'deployment',
          'project_management',
        ],
        discoveryHours: 12,
        technicalSpecificationHours: 18,
        wireframeScreenCount: 14,
        prototypeFlowCount: 3,
        uiScreenCount: 12,
        designSystemComponentCount: 24,
        staticPageCount: 6,
        dynamicScreenCount: 8,
        interactiveComponentCount: 10,
        apiEndpointCount: 22,
        databaseEntityCount: 9,
        businessRuleCount: 15,
        authFlowCount: 3,
        roleCount: 4,
        productTypeCount: 2,
        checkoutFlowCount: 1,
        paymentGatewayCount: 2,
        shippingMethodCount: 3,
        externalIntegrationCount: 4,
        webhookCount: 5,
        notificationTemplateCount: 8,
        thirdPartyLicensesCost: 2400,
        qaHours: 36,
        automatedTestCount: 25,
        securityReviewHours: 12,
        accessibilityAuditHours: 8,
        environmentCount: 3,
        cicdPipelineCount: 1,
        releaseCount: 2,
        hostingSetupCost: 1600,
        projectManagementHours: 30,
      },
      {},
    );

    expect(result).toMatchObject({
      discoveryHours: 12,
      technicalSpecificationHours: 18,
      wireframeScreenCount: 14,
      prototypeFlowCount: 3,
      uiScreenCount: 12,
      designSystemComponentCount: 24,
      staticPageCount: 6,
      dynamicScreenCount: 8,
      interactiveComponentCount: 10,
      apiEndpointCount: 22,
      databaseEntityCount: 9,
      businessRuleCount: 15,
      authFlowCount: 3,
      roleCount: 4,
      productTypeCount: 2,
      checkoutFlowCount: 1,
      paymentGatewayCount: 2,
      shippingMethodCount: 3,
      externalIntegrationCount: 4,
      webhookCount: 5,
      notificationTemplateCount: 8,
      thirdPartyLicensesCost: 2400,
      qaHours: 36,
      automatedTestCount: 25,
      securityReviewHours: 12,
      accessibilityAuditHours: 8,
      environmentCount: 3,
      cicdPipelineCount: 1,
      releaseCount: 2,
      hostingSetupCost: 1600,
      projectManagementHours: 30,
    });
  });

  it('zeros stale quantities and actual costs from disabled modules', () => {
    const result = deriveItWebMeasurements(
      null,
      {
        enabledWorkModules: ['frontend'],
        staticPageCount: 5,
        dynamicScreenCount: 4,
        apiEndpointCount: 30,
        paymentGatewayCount: 2,
        qaHours: 40,
        thirdPartyLicensesCost: 3000,
        hostingSetupCost: 1800,
        contentProductionCost: 4200,
      },
      {},
    );

    expect(result.staticPageCount).toBe(5);
    expect(result.dynamicScreenCount).toBe(4);
    expect(result.apiEndpointCount).toBe(0);
    expect(result.paymentGatewayCount).toBe(0);
    expect(result.qaHours).toBe(0);
    expect(result.thirdPartyLicensesCost).toBe(0);
    expect(result.hostingSetupCost).toBe(0);
    expect(result.contentProductionCost).toBe(0);
  });

  it('builds only selected stages and keeps every estimator price independent', () => {
    const engine = new EstimatePricingEngine();
    const diagnostic = {
      enabledWorkModules: ['frontend', 'backend'],
      staticPageCount: 5,
      dynamicScreenCount: 3,
      apiEndpointCount: 12,
      databaseEntityCount: 6,
    };
    const measurements = deriveItWebMeasurements(null, diagnostic, {});
    const rules = itWebBlueprint.pricingRules.map((item, index) => ({
      ...item,
      unitPrice: 100 + index,
    }));
    const lines = engine.buildLinesFromRules(rules, measurements, {
      enabledWorkModules: diagnostic.enabledWorkModules,
      config: itWebBlueprint as EstimateBlueprintConfig,
      diagnostic,
    });

    expect(lines.some((line) => line.description === 'Pagină statică responsive — lucrări')).toBe(true);
    expect(lines.some((line) => line.description === 'Endpoint API — lucrări')).toBe(true);
    expect(lines.some((line) => line.stageCode === 'ui')).toBe(false);
    expect(lines.some((line) => line.stageCode === 'calitate')).toBe(false);
    expect(new Set(lines.map((line) => line.unitPrice)).size).toBe(lines.length);
  });
});
