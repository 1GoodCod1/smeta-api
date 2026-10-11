const assert = require('node:assert/strict');
const { test } = require('node:test');
const { CalculatorService } = require('../dist/src/calculator/calculator.service');
const { EstimatePricingEngine } = require('../dist/src/modules/estimates/pricing/pricing-engine.service');
const { sanitizeRecord } = require('../dist/src/calculator/input-limits');

const service = new CalculatorService(new EstimatePricingEngine());
const estimatorPrices = (category, price = 100) => Object.fromEntries(
  category.config.pricingRules.map((rule) => [rule.priceKey, price]),
);

test('publishes all migrated estimate categories', () => {
  const categories = service.listCategories('ru');
  const retiredSlugs = ['cleaning', 'it-networks', 'acoperis-plat', 'mobila'];
  assert.equal(categories.length, 12);
  assert.ok(categories.some((category) => category.slug === 'constructii'));
  assert.ok(!categories.some((category) => retiredSlugs.includes(category.slug)));
  for (const slug of retiredSlugs) assert.equal(service.getCategory(slug, 'ru'), null);
  assert.ok(categories.every((category) => category.image.endsWith('.webp')));
});

test('exposes a unique estimator price key for every pricing row', () => {
  for (const summary of service.listCategories('ru')) {
    const category = service.getCategory(summary.slug, 'ru');
    const keys = category.config.pricingRules.map((rule) => rule.priceKey);
    assert.equal(new Set(keys).size, keys.length, `${summary.slug}: duplicate price key`);
    assert.ok(keys.every((key) => typeof key === 'string' && key.length > 5));
  }
});

test('calculates a non-empty construction estimate', () => {
  const category = service.getCategory('constructii', 'ru');
  assert.ok(category);

  const result = service.calculate({
    categorySlug: 'constructii',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['foundations', 'concrete_frame', 'slabs', 'masonry'],
      foundationFormworkAreaM2: 80,
      foundationConcreteM3: 35,
      foundationRebarKg: 4200,
      frameFormworkM2: 240,
      frameConcreteM3: 55,
      frameRebarKg: 7800,
      slabFormworkM2: 320,
      slabConcreteM3: 65,
      slabRebarKg: 8200,
      exteriorMasonryM3: 50,
      interiorMasonryM3: 20,
      lintelLengthM: 36,
      materialIncluded: true,
    },
    plan2d: { rooms: [], points: [] },
    marginPct: 12,
    riskReservePct: 5,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
    siteFloor: 0,
    unitPrices: estimatorPrices(category),
  });

  assert.ok(result.stages.length > 0);
  assert.ok(result.totals.laborTotal > 0);
  assert.ok(result.totals.grandTotal > result.totals.subtotal);
  assert.equal(result.totals.currency, 'MDL');
  assert.equal(result.pricing.complete, true);
});

test('never uses hidden reference prices', () => {
  const category = service.getCategory('constructii', 'ru');
  const result = service.calculate({
    categorySlug: 'constructii',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['foundations'],
      foundationFormworkAreaM2: 40,
      foundationConcreteM3: 18,
      foundationRebarKg: 2200,
      materialIncluded: true,
    },
    plan2d: { rooms: [], points: [] },
  });
  assert.equal(result.pricing.complete, false);
  assert.ok(result.pricing.missingRuleKeys.length > 0);
  assert.ok(result.stages.flatMap((stage) => stage.lines).some((line) => line.unitPrice === 0));
});

test('construction estimate starts empty and never invents quantities from building area', () => {
  const category = service.getCategory('constructii', 'ru');
  const result = service.calculate({
    categorySlug: 'constructii',
    locale: 'ru',
    diagnostic: { ...category.defaults, materialIncluded: true },
    plan2d: {
      rooms: [{ id: 'building', name: 'Building', width: 30, height: 20 }],
      points: [{ id: 'column-1', type: 'column' }],
    },
  });

  assert.deepEqual(category.defaults.enabledWorkModules, []);
  assert.equal(category.config.workModules.length, 24);
  assert.equal(category.config.siteFloorApplicable, false);
  assert.equal(result.stages.length, 0);
  assert.equal(result.totals.grandTotalWithVat, 0);
  assert.equal(result.pricing.complete, false);
  assert.equal(result.measurements.mechanicalExcavationM3, 0);
  assert.equal(result.measurements.foundationConcreteM3, 0);
  assert.equal(result.measurements.foundationRebarKg, 0);
  assert.equal(result.measurements.frameConcreteM3, 0);
  assert.equal(result.measurements.exteriorMasonryM3, 0);
});

test('construction material and labor prices remain independent without hidden coefficients', () => {
  const category = service.getCategory('constructii', 'ru');
  const materialRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'foundationConcreteM3' && rule.kind === 'material',
  );
  const laborRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'foundationConcreteM3' && rule.kind === 'labor',
  );
  assert.ok(materialRule);
  assert.ok(laborRule);
  assert.notEqual(materialRule.priceKey, laborRule.priceKey);

  const result = service.calculate({
    categorySlug: 'constructii',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['foundations'],
      foundationConcreteM3: 10,
      materialIncluded: true,
    },
    unitPrices: {
      [materialRule.priceKey]: 40,
      [laborRule.priceKey]: 70,
    },
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.equal(result.pricing.complete, true);
  assert.equal(result.totals.materialTotal, 400);
  assert.equal(result.totals.laborTotal, 700);
  assert.equal(result.totals.grandTotal, 1100);
});

test('disabled construction modules exclude stale quantities and actual costs', () => {
  const category = service.getCategory('constructii', 'ru');
  const foundationRules = category.config.pricingRules.filter((rule) => rule.moduleKey === 'foundations');
  const result = service.calculate({
    categorySlug: 'constructii',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['foundations'],
      foundationConcreteM3: 20,
      frameConcreteM3: 90,
      slabConcreteM3: 60,
      siteLogisticsCost: 30_000,
      constructionEquipmentCost: 50_000,
      specialistSubcontractCost: 25_000,
      materialIncluded: true,
    },
    unitPrices: Object.fromEntries(foundationRules.map((rule) => [rule.priceKey, 100])),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.deepEqual(result.stages.map((stage) => stage.code), ['fundatii']);
  assert.equal(result.measurements.frameConcreteM3, 0);
  assert.equal(result.measurements.slabConcreteM3, 0);
  assert.equal(result.measurements.siteLogisticsCost, 0);
  assert.equal(result.measurements.constructionEquipmentCost, 0);
  assert.equal(result.measurements.specialistSubcontractCost, 0);
  assert.equal(result.totals.grandTotal, 4000);
});

test('complete construction estimate includes only explicitly selected professional work', () => {
  const category = service.getCategory('constructii', 'ru');
  const enabledWorkModules = [
    'excavation',
    'subbase',
    'foundations',
    'waterproofing',
    'concrete_frame',
    'slabs',
    'masonry',
    'quality_control',
    'equipment',
  ];
  const result = service.calculate({
    categorySlug: 'constructii',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules,
      mechanicalExcavationM3: 420,
      manualExcavationM3: 24,
      soilHaulageM3: 180,
      backfillM3: 210,
      compactionM3: 210,
      geotextileAreaM2: 360,
      aggregateSubbaseM3: 95,
      blindingConcreteM3: 18,
      foundationFormworkAreaM2: 160,
      foundationConcreteM3: 92,
      foundationRebarKg: 11500,
      verticalWaterproofingM2: 240,
      protectionMembraneM2: 240,
      frameFormworkM2: 980,
      frameConcreteM3: 210,
      frameRebarKg: 31000,
      slabFormworkM2: 1250,
      slabConcreteM3: 240,
      slabRebarKg: 29000,
      exteriorMasonryM3: 180,
      interiorMasonryM3: 90,
      lintelLengthM: 120,
      concreteTestCount: 18,
      compactionTestCount: 8,
      asBuiltSurveyHours: 20,
      specialistSubcontractCost: 32000,
      excavatorHours: 50,
      concretePumpHours: 42,
      craneHours: 36,
      constructionEquipmentCost: 75000,
      materialIncluded: true,
    },
    unitPrices: estimatorPrices(category, 100),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.deepEqual(
    result.stages.map((stage) => stage.code),
    ['terasamente', 'straturi_baza', 'fundatii', 'hidroizolatii', 'cadru_beton', 'plansee', 'zidarie', 'control_calitate', 'utilaje'],
  );
  assert.equal(result.pricing.complete, true);
  assert.equal(result.pricing.missingRuleKeys.length, 0);
  assert.equal(result.measurements.foundationConcreteM3, 92);
  assert.equal(result.measurements.frameRebarKg, 31000);
  assert.equal(result.measurements.slabConcreteM3, 240);
  assert.equal(result.measurements.exteriorMasonryM3, 180);
  assert.ok(result.totals.materialTotal > 100_000);
  assert.ok(result.totals.laborTotal > 0);
});

test('rejects prototype-pollution keys and oversized strings', () => {
  const polluted = Object.create(null);
  polluted.__proto__ = { admin: true };
  assert.throws(() => sanitizeRecord(polluted, 'diagnostic'), /invalid key/);
  assert.throws(() => sanitizeRecord({ note: 'x'.repeat(241) }, 'diagnostic'), /long value/);
});

test('every category exposes professional inputs and calculates quoted supplier costs', () => {
  for (const categorySummary of service.listCategories('ru')) {
    const category = service.getCategory(categorySummary.slug, 'ru');
    assert.ok(category, categorySummary.slug);

    const profile = category.config.professionalProfile;
    assert.ok(profile, `${categorySummary.slug}: professional profile`);
    assert.equal(profile.supplierCostKeys.length, 3, `${categorySummary.slug}: supplier costs`);

    const diagnostic = {
      ...category.defaults,
      enabledWorkModules: category.config.workModules.map((module) => module.key),
      materialIncluded: true,
    };
    for (const key of profile.criticalFieldKeys) {
      const value = diagnostic[key];
      const field = category.config.customFields.find((item) => item.key === key);
      if (typeof value !== 'number' || value <= 0) diagnostic[key] = Math.max(1, field?.validation?.min ?? 1);
    }
    diagnostic[profile.supplierCostKeys[0]] = 1000;

    const result = service.calculate({
      categorySlug: categorySummary.slug,
      locale: 'ru',
      diagnostic,
      plan2d: profile.usesRoomPlan
        ? { rooms: [{ id: 'room-1', name: 'Room 1', width: 4, height: 5 }], points: [] }
        : { rooms: [], points: [] },
      accessDifficulty: 'easy',
      urgency: 'normal',
    });

    const quotedLine = result.stages.flatMap((stage) => stage.lines)
      .find((line) => line.ruleKey.includes(`#${profile.supplierCostKeys[0]}#`));
    assert.ok(quotedLine, `${categorySummary.slug}: quoted line`);
    assert.equal(quotedLine.lineTotal, 1000, `${categorySummary.slug}: quoted total`);
    assert.ok(result.quality.score > 0, `${categorySummary.slug}: quality score`);
  }
});

test('empty estimates do not warn about supplier quotes', () => {
  const category = service.getCategory('panouri-solare', 'ru');
  const result = service.calculate({
    categorySlug: 'panouri-solare',
    locale: 'ru',
    diagnostic: { ...category.defaults, materialIncluded: true },
    plan2d: { rooms: [], points: [] },
  });

  assert.equal(result.quality.supplierQuotesMissing, false);
  assert.equal(result.quality.status, 'draft');
  assert.equal(result.quality.score, 20);
  assert.ok(!result.warnings.some((warning) => warning.key === 'supplierQuotesMissing'));
});

test('active material estimates warn when supplier quotes are missing', () => {
  const category = service.getCategory('panouri-solare', 'ru');
  const result = service.calculate({
    categorySlug: 'panouri-solare',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['mounting_structure'],
      mountingRailLengthM: 12,
      materialIncluded: true,
    },
    plan2d: { rooms: [], points: [] },
  });

  assert.equal(result.quality.supplierQuotesMissing, true);
  assert.ok(result.warnings.some((warning) => warning.key === 'supplierQuotesMissing'));
});

test('solar estimate starts empty and never invents quantities from plan points', () => {
  const category = service.getCategory('panouri-solare', 'ru');
  const result = service.calculate({
    categorySlug: 'panouri-solare',
    locale: 'ru',
    diagnostic: { ...category.defaults, materialIncluded: true },
    plan2d: {
      rooms: [],
      points: [
        { id: 'panel-1', type: 'solar_panel' },
        { id: 'panel-2', type: 'solar_panel' },
        { id: 'inverter-1', type: 'inverter' },
      ],
    },
  });

  assert.deepEqual(category.defaults.enabledWorkModules, []);
  assert.equal(category.config.siteFloorApplicable, false);
  assert.equal(category.config.planPointTypes.length, 0);
  assert.equal(result.stages.length, 0);
  assert.equal(result.totals.grandTotalWithVat, 0);
  assert.equal(result.measurements.panelCount, 0);
  assert.equal(result.measurements.stringInverterCount, 0);
  assert.equal(result.measurements.optimizerCount, 0);
  assert.equal(result.measurements.dcCableLengthM, 0);
});

test('solar material and labor prices remain independent without roof or waste multipliers', () => {
  const category = service.getCategory('panouri-solare', 'ru');
  const materialRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'mountingRailLengthM' && rule.kind === 'material',
  );
  const laborRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'mountingRailLengthM' && rule.kind === 'labor',
  );
  assert.ok(materialRule);
  assert.ok(laborRule);
  assert.notEqual(materialRule.priceKey, laborRule.priceKey);

  const result = service.calculate({
    categorySlug: 'panouri-solare',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['mounting_structure'],
      mountingRailLengthM: 20,
      materialIncluded: true,
    },
    unitPrices: {
      [materialRule.priceKey]: 40,
      [laborRule.priceKey]: 70,
    },
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.equal(result.pricing.complete, true);
  assert.equal(result.totals.materialTotal, 800);
  assert.equal(result.totals.laborTotal, 1400);
  assert.equal(result.totals.grandTotal, 2200);
  assert.equal(result.measurements.roofMultiplier, undefined);
});

test('disabled solar modules exclude stale quantities and supplier costs', () => {
  const category = service.getCategory('panouri-solare', 'ru');
  const panelRules = category.config.pricingRules.filter((rule) => rule.moduleKey === 'panels');
  const result = service.calculate({
    categorySlug: 'panouri-solare',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['panels'],
      panelCount: 10,
      solarPanelSupplyCost: 40_000,
      stringInverterCount: 1,
      inverterSupplyCost: 18_000,
      batteryModuleCount: 2,
      batteryCapacityKwh: 10,
      batterySupplyCost: 60_000,
      materialIncluded: true,
    },
    unitPrices: Object.fromEntries(panelRules.map((rule) => [rule.priceKey, 100])),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.deepEqual(result.stages.map((stage) => stage.code), ['panouri']);
  assert.equal(result.measurements.stringInverterCount, 0);
  assert.equal(result.measurements.batteryModuleCount, 0);
  assert.ok(!result.stages.flatMap((stage) => stage.lines)
    .some((line) => line.ruleKey.includes('#inverterSupplyCost#') || line.ruleKey.includes('#batterySupplyCost#')));
  assert.equal(result.totals.grandTotal, 41_000);
});

test('complete solar estimate contains only selected professional work', () => {
  const category = service.getCategory('panouri-solare', 'ru');
  const enabledWorkModules = [
    'mounting_structure',
    'panels',
    'inverters',
    'batteries',
    'dc_cabling',
    'protection',
    'grounding',
    'commissioning',
  ];
  const result = service.calculate({
    categorySlug: 'panouri-solare',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules,
      mountingRailLengthM: 48,
      roofAnchorCount: 36,
      panelCount: 18,
      solarPanelSupplyCost: 72_000,
      stringInverterCount: 1,
      inverterSupplyCost: 26_000,
      batteryModuleCount: 2,
      batteryCapacityKwh: 10,
      batterySupplyCost: 65_000,
      dcCableLengthM: 90,
      connectorPairCount: 18,
      dcStringCount: 2,
      dcProtectionPanelCount: 1,
      acProtectionPanelCount: 1,
      surgeProtectionDeviceCount: 4,
      groundingConductorLengthM: 30,
      groundingElectrodeCount: 3,
      electricalTestHours: 6,
      commissioningHours: 4,
      materialIncluded: true,
    },
    unitPrices: estimatorPrices(category, 100),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.deepEqual(
    result.stages.map((stage) => stage.code),
    ['structura', 'panouri', 'invertoare', 'acumulatori', 'cablare_dc', 'protectii', 'impamantare', 'punere_in_functiune'],
  );
  assert.equal(result.pricing.complete, true);
  assert.equal(result.pricing.missingRuleKeys.length, 0);
  assert.equal(result.measurements.panelCount, 18);
  assert.equal(result.measurements.batteryCapacityKwh, 10);
  assert.equal(result.measurements.dcCableLengthM, 90);
  assert.ok(result.totals.laborTotal > 0);
  assert.ok(result.totals.materialTotal > 163_000);
});

test('climate estimate starts empty and never invents quantities', () => {
  const category = service.getCategory('clima', 'ru');
  const result = service.calculate({
    categorySlug: 'clima',
    locale: 'ru',
    diagnostic: { ...category.defaults, materialIncluded: true },
    plan2d: {
      rooms: [{ id: 'room-1', name: 'Room', width: 4, height: 5 }],
      points: [
        { id: 'indoor-1', type: 'indoor' },
        { id: 'outdoor-1', type: 'outdoor' },
        { id: 'route-1', type: 'route' },
      ],
    },
  });

  assert.deepEqual(category.defaults.enabledWorkModules, []);
  assert.equal(category.config.estimatorOnlyPricing, true);
  assert.equal(category.config.siteFloorApplicable, false);
  assert.equal(category.config.professionalProfile.usesRoomPlan, false);
  assert.equal(result.stages.length, 0);
  assert.equal(result.totals.grandTotalWithVat, 0);
  assert.equal(result.measurements.routeLengthM, 0);
  assert.equal(result.measurements.indoorUnitCount, 0);
  assert.equal(result.measurements.outdoorUnitCount, 0);
  assert.equal(result.measurements.drainLengthM, 0);
  assert.equal(result.measurements.pumpCount, 0);
  assert.equal(result.quality.score, 20);
});

test('climate material and labor prices remain independent', () => {
  const category = service.getCategory('clima', 'ru');
  const materialRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'routeLengthM' && rule.kind === 'material',
  );
  const laborRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'routeLengthM' && rule.kind === 'labor',
  );
  assert.ok(materialRule);
  assert.ok(laborRule);
  assert.notEqual(materialRule.priceKey, laborRule.priceKey);

  const result = service.calculate({
    categorySlug: 'clima',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['route'],
      routeLengthM: 10,
      materialIncluded: true,
    },
    unitPrices: {
      [materialRule.priceKey]: 40,
      [laborRule.priceKey]: 70,
    },
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.equal(result.pricing.complete, true);
  assert.equal(result.totals.materialTotal, 420);
  assert.equal(result.totals.laborTotal, 700);
  assert.equal(result.totals.grandTotal, 1120);
});

test('disabled climate modules exclude stale quantities and supplier costs', () => {
  const category = service.getCategory('clima', 'ru');
  const routeRules = category.config.pricingRules.filter((rule) => rule.moduleKey === 'route');
  const result = service.calculate({
    categorySlug: 'clima',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['route'],
      routeLengthM: 4,
      indoorUnitCount: 3,
      outdoorUnitCount: 1,
      climateEquipmentCost: 25_000,
      materialIncluded: true,
    },
    unitPrices: Object.fromEntries(routeRules.map((rule) => [rule.priceKey, 100])),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
  });

  assert.ok(result.stages.some((stage) => stage.code === 'traseu'));
  assert.ok(!result.stages.some((stage) => stage.code === 'montaj'));
  assert.ok(!result.stages.flatMap((stage) => stage.lines)
    .some((line) => line.ruleKey.includes('#climateEquipmentCost#')));
  assert.ok(result.totals.grandTotal < 25_000);
});

test('complete climate estimate includes only explicitly selected work', () => {
  const category = service.getCategory('clima', 'ru');
  const enabledWorkModules = category.config.workModules.map((module) => module.key);
  const result = service.calculate({
    categorySlug: 'clima',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules,
      inspectionHours: 2,
      routeLengthM: 12,
      wallCoreDrillingCount: 2,
      indoorUnitCount: 2,
      outdoorUnitCount: 1,
      drainLengthM: 9,
      pumpCount: 1,
      heightWorkHours: 3,
      commissioningCount: 2,
      maintenanceCount: 2,
      climateEquipmentCost: 18_000,
      climateConsumablesCost: 900,
      liftingEquipmentCost: 1_200,
      materialIncluded: true,
    },
    unitPrices: estimatorPrices(category, 100),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.deepEqual(
    result.stages.map((stage) => stage.code),
    ['inspectie', 'traseu', 'montaj', 'drenaj', 'pompa', 'inaltime', 'testare', 'mentenanta'],
  );
  assert.equal(result.pricing.complete, true);
  assert.equal(result.pricing.missingRuleKeys.length, 0);
  assert.ok(!result.warnings.some((warning) => warning.key === 'estimatorPricesMissing'));
  assert.ok(result.totals.laborTotal > 0);
  assert.ok(result.totals.materialTotal > 20_000);
});

test('finishing estimate starts empty and never derives areas from rooms', () => {
  const category = service.getCategory('lucrari-finisaj', 'ru');
  const result = service.calculate({
    categorySlug: 'lucrari-finisaj',
    locale: 'ru',
    diagnostic: { ...category.defaults, materialIncluded: true },
    plan2d: { rooms: [{ id: 'room-1', name: 'Room', width: 6, height: 5 }], points: [] },
  });

  assert.deepEqual(category.defaults.enabledWorkModules, []);
  assert.equal(category.config.estimatorOnlyPricing, true);
  assert.equal(category.config.siteFloorApplicable, false);
  assert.equal(category.config.professionalProfile.usesRoomPlan, false);
  assert.equal(result.stages.length, 0);
  assert.equal(result.totals.grandTotalWithVat, 0);
  assert.equal(result.measurements.paintArea, 0);
  assert.equal(result.measurements.ceilingArea, 0);
  assert.equal(result.measurements.baseboardLengthM, 0);
  assert.equal(result.measurements.cleaningArea, 0);
  assert.equal(result.measurements.complexityMultiplier, undefined);
  assert.equal(result.quality.score, 20);
});

test('finishing material and labor prices remain independent without hidden waste', () => {
  const category = service.getCategory('lucrari-finisaj', 'ru');
  const materialRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'paintArea' && rule.kind === 'material',
  );
  const laborRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'paintArea' && rule.kind === 'labor',
  );
  assert.ok(materialRule);
  assert.ok(laborRule);
  assert.notEqual(materialRule.priceKey, laborRule.priceKey);

  const result = service.calculate({
    categorySlug: 'lucrari-finisaj',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['paint'],
      paintArea: 10,
      materialIncluded: true,
    },
    unitPrices: {
      [materialRule.priceKey]: 40,
      [laborRule.priceKey]: 70,
    },
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.equal(result.pricing.complete, true);
  assert.equal(result.totals.materialTotal, 400);
  assert.equal(result.totals.laborTotal, 700);
  assert.equal(result.totals.grandTotal, 1100);
});

test('disabled finishing modules exclude stale quantities and their actual costs', () => {
  const category = service.getCategory('lucrari-finisaj', 'ru');
  const paintRules = category.config.pricingRules.filter((rule) => rule.moduleKey === 'paint');
  const result = service.calculate({
    categorySlug: 'lucrari-finisaj',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['paint'],
      paintArea: 20,
      tileArea: 30,
      demolitionArea: 40,
      debrisDisposalCost: 15_000,
      materialIncluded: true,
    },
    unitPrices: Object.fromEntries(paintRules.map((rule) => [rule.priceKey, 100])),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
  });

  assert.deepEqual(result.stages.map((stage) => stage.code), ['vopsire_tapet']);
  assert.ok(!result.stages.flatMap((stage) => stage.lines)
    .some((line) => line.ruleKey.includes('#debrisDisposalCost#')));
  assert.equal(result.totals.grandTotal, 4_000);
});

test('complete finishing estimate includes every selected module and actual cost stage', () => {
  const category = service.getCategory('lucrari-finisaj', 'ru');
  const enabledWorkModules = category.config.workModules.map((module) => module.key);
  const diagnostic = {
    ...category.defaults,
    enabledWorkModules,
    demolitionArea: 10,
    preparationArea: 70,
    plasterArea: 50,
    partitionArea: 18,
    puttyArea: 70,
    paintArea: 60,
    decorativePlasterArea: 10,
    wallpaperArea: 12,
    ceilingArea: 30,
    drywallArea: 8,
    stretchCeilingArea: 20,
    waterproofingArea: 9,
    tileArea: 28,
    screedArea: 30,
    flooringArea: 20,
    parquetArea: 10,
    baseboardLengthM: 24,
    doorSlopeLengthM: 14,
    cleaningArea: 30,
    finishMaterialsQuoteCost: 5_000,
    debrisDisposalCost: 1_200,
    finishingDeliveryCost: 800,
    materialIncluded: true,
  };
  const result = service.calculate({
    categorySlug: 'lucrari-finisaj',
    locale: 'ru',
    diagnostic,
    plan2d: { rooms: [], points: [] },
    unitPrices: estimatorPrices(category, 100),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.deepEqual(
    result.stages.map((stage) => stage.code),
    ['demontare', 'pregatire', 'pereti_gk', 'tencuiala', 'glet', 'tavane', 'gresie_faianta', 'pardoseala', 'vopsire_tapet', 'finisaje_detalii', 'curatenie_predare', 'costuri'],
  );
  assert.equal(result.pricing.complete, true);
  assert.equal(result.pricing.missingRuleKeys.length, 0);
  assert.ok(!result.warnings.some((warning) => warning.key === 'estimatorPricesMissing'));
  assert.ok(result.totals.laborTotal > 0);
  assert.ok(result.totals.materialTotal > 7_000);
});

test('pavaj estimate starts empty and never invents quantities', () => {
  const category = service.getCategory('pavaj', 'ru');
  const result = service.calculate({
    categorySlug: 'pavaj',
    locale: 'ru',
    diagnostic: { ...category.defaults, materialIncluded: true },
    plan2d: { rooms: [{ id: 'yard-1', name: 'Yard', width: 10, height: 10 }], points: [] },
  });

  assert.deepEqual(category.defaults.enabledWorkModules, []);
  assert.equal(category.config.siteFloorApplicable, false);
  assert.equal(category.config.professionalProfile.usesRoomPlan, false);
  assert.equal(result.stages.length, 0);
  assert.equal(result.totals.grandTotalWithVat, 0);
  assert.equal(result.measurements.pavementAreaM2, 0);
  assert.equal(result.measurements.borderLengthM, 0);
  assert.equal(result.measurements.gravelSupplyVolumeM3, 0);
  assert.equal(result.quality.score, 20);
});

test('pavaj material and labor prices remain independent without hidden waste', () => {
  const category = service.getCategory('pavaj', 'ru');
  const laborRule = category.config.pricingRules.find(
    (rule) => rule.qtyKey === 'pavementAreaM2' && rule.kind === 'labor',
  );
  assert.ok(laborRule);

  const result = service.calculate({
    categorySlug: 'pavaj',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['paving'],
      pavementAreaM2: 50,
      paverSupplyAreaM2: 55,
      paverCutLengthM: 15,
      materialIncluded: true,
    },
    unitPrices: {
      [laborRule.priceKey]: 120,
    },
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.equal(result.stages.length, 1);
  assert.equal(result.stages[0].code, 'montaj');
  assert.ok(result.totals.laborTotal >= 6000);
});

test('disabled pavaj modules exclude stale quantities and supplier costs', () => {
  const category = service.getCategory('pavaj', 'ru');
  const pavingRules = category.config.pricingRules.filter((rule) => rule.moduleKey === 'paving');
  const result = service.calculate({
    categorySlug: 'pavaj',
    locale: 'ru',
    diagnostic: {
      ...category.defaults,
      enabledWorkModules: ['paving'],
      pavementAreaM2: 40,
      paverSupplyAreaM2: 44,
      borderLengthM: 30,
      borderConcreteM3: 1,
      concreteBaseConcreteM3: 5,
      pavingHaulageCost: 10_000,
      materialIncluded: true,
    },
    unitPrices: Object.fromEntries(pavingRules.map((rule) => [rule.priceKey, 100])),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
  });

  assert.deepEqual(result.stages.map((stage) => stage.code), ['montaj']);
  assert.ok(!result.stages.some((stage) => stage.code === 'borduri'));
  assert.ok(!result.stages.some((stage) => stage.code === 'pat_beton'));
  assert.ok(!result.stages.flatMap((stage) => stage.lines)
    .some((line) => line.ruleKey.includes('#pavingHaulageCost#')));
});

test('complete pavaj estimate includes selected modules and calculated costs', () => {
  const category = service.getCategory('pavaj', 'ru');
  const enabledWorkModules = category.config.workModules.map((module) => module.key);
  const diagnostic = {
    ...category.defaults,
    enabledWorkModules,
    oldPavingRemovalAreaM2: 20,
    oldConcreteRemovalAreaM2: 10,
    removalWasteM3: 6,
    mechanicalExcavationM3: 20,
    manualExcavationM3: 4,
    soilHaulageM3: 25,
    subgradePreparationAreaM2: 80,
    geotextileAreaM2: 90,
    gravelSupplyVolumeM3: 16,
    gravelCompactionVolumeM3: 12,
    beddingSandVolumeM3: 4,
    sandScreedingAreaM2: 80,
    concreteBaseFormworkM2: 10,
    concreteBaseConcreteM3: 6,
    concreteBaseRebarKg: 200,
    borderLengthM: 35,
    borderConcreteM3: 1,
    pavementAreaM2: 80,
    paverSupplyAreaM2: 88,
    paverCutLengthM: 20,
    stepsLengthM: 4,
    stepFoundationConcreteM3: 0.8,
    stepCount: 3,
    drainageChannelLengthM: 8,
    drainOutletCount: 2,
    drainageConcreteM3: 0.3,
    manholeAdjustmentCount: 2,
    manholeReplacementCount: 1,
    jointSandAreaM2: 80,
    finalCompactionAreaM2: 80,
    cleaningAreaM2: 80,
    handoverHours: 2,
    pavingMaterialQuoteCost: 15_000,
    pavingHaulageCost: 2_500,
    compactionEquipmentCost: 1_200,
    materialIncluded: true,
  };
  const result = service.calculate({
    categorySlug: 'pavaj',
    locale: 'ru',
    diagnostic,
    plan2d: { rooms: [], points: [] },
    unitPrices: estimatorPrices(category, 100),
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.ok(result.stages.length >= 10);
  assert.equal(result.pricing.complete, true);
  assert.equal(result.pricing.missingRuleKeys.length, 0);
  assert.ok(result.totals.laborTotal > 0);
  assert.ok(result.totals.materialTotal > 18_000);
});

test('custom estimator items are priced on the server from minor units and grouped into their section', () => {
  const category = service.getCategory('constructii', 'ru');
  const result = service.calculate({
    categorySlug: 'constructii',
    locale: 'ru',
    diagnostic: { ...category.defaults, enabledWorkModules: [] },
    plan2d: { rooms: [], points: [] },
    unitPrices: {},
    customItems: [{
      id: 'custom-line-1',
      title: 'Нестандартный монтаж',
      kind: 'service',
      section: 'Дополнительные работы',
      quantity: 2.5,
      unit: 'ore',
      unitPriceMinor: 12_345,
      note: 'По согласованному заданию',
    }],
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
    accessDifficulty: 'easy',
    urgency: 'normal',
  });

  assert.equal(result.stages.length, 1);
  assert.equal(result.stages[0].name, 'Дополнительные работы');
  assert.equal(result.stages[0].lines[0].unitPrice, 123.45);
  assert.equal(result.stages[0].lines[0].lineTotal, 308.63);
  assert.equal(result.totals.grandTotal, 308.63);
  assert.equal(result.pricing.complete, true);
  assert.deepEqual(result.pricing.requiredRuleKeys, ['custom:custom-line-1']);
});

test('a custom estimator item with no price keeps the estimate incomplete', () => {
  const category = service.getCategory('constructii', 'ru');
  const result = service.calculate({
    categorySlug: 'constructii',
    locale: 'ru',
    diagnostic: { ...category.defaults, enabledWorkModules: [] },
    customItems: [{
      id: 'custom-line-2',
      title: 'Дополнительный материал',
      kind: 'material',
      section: 'Дополнительные работы',
      quantity: 3,
      unit: 'buc',
      unitPriceMinor: 0,
    }],
    marginPct: 0,
    riskReservePct: 0,
    vatRate: 0,
  });

  assert.equal(result.stages[0].lines[0].lineTotal, 0);
  assert.equal(result.pricing.complete, false);
  assert.deepEqual(result.pricing.missingRuleKeys, ['custom:custom-line-2']);
});
