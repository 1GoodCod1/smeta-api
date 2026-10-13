import { deriveClimaMeasurements } from './climate-measurements.util';
import { runSanityChecks } from '../../../utils/calculation/sanity-checks.util';
import { climaBlueprint } from '../../../../../../prisma/estimates/estimate-blueprints/categories/clima.blueprint';

describe('climate measurements (clima)', () => {
  it('keeps an empty estimate empty', () => {
    const result = deriveClimaMeasurements(
      {
        rooms: [{ id: 'room-1', name: 'Room', width: 4, height: 5 }],
        points: [
          { id: '1', type: 'indoor' },
          { id: '2', type: 'outdoor' },
          { id: '3', type: 'route' },
        ],
      },
      {},
      {},
    );

    expect(result).toMatchObject({
      inspectionHours: 0,
      travelKm: 0,
      routeLengthM: 0,
      wallCoreDrillingCount: 0,
      indoorUnitCount: 0,
      outdoorUnitCount: 0,
      drainLengthM: 0,
      pumpCount: 0,
      heightWorkHours: 0,
      commissioningCount: 0,
      maintenanceCount: 0,
    });
    expect(result.acUnits).toBeUndefined();
  });

  it('uses only quantities entered by the estimator', () => {
    const result = deriveClimaMeasurements(
      null,
      {
        inspectionHours: 1.5,
        routeLengthM: 12,
        wallCoreDrillingCount: 2,
        indoorUnitCount: 3,
        outdoorUnitCount: 1,
        drainLengthM: 8,
        pumpCount: 1,
        heightWorkHours: 4,
        commissioningCount: 2,
        maintenanceCount: 3,
      },
      { climateEquipmentCost: 15_000 },
    );

    expect(result).toMatchObject({
      inspectionHours: 1.5,
      routeLengthM: 12,
      wallCoreDrillingCount: 2,
      indoorUnitCount: 3,
      outdoorUnitCount: 1,
      drainLengthM: 8,
      pumpCount: 1,
      heightWorkHours: 4,
      commissioningCount: 2,
      maintenanceCount: 3,
      climateEquipmentCost: 15_000,
    });
  });

  it('does not derive drain, drilling, pump, maintenance or commissioning from unit counts', () => {
    const result = deriveClimaMeasurements(
      null,
      { indoorUnitCount: 4, outdoorUnitCount: 2, routeLengthM: 20 },
      {},
    );

    expect(result.drainLengthM).toBe(0);
    expect(result.wallCoreDrillingCount).toBe(0);
    expect(result.pumpCount).toBe(0);
    expect(result.maintenanceCount).toBe(0);
    expect(result.commissioningCount).toBe(0);
    expect(result.heightWorkHours).toBe(0);
  });

  it('clamps negative quantities to zero', () => {
    const result = deriveClimaMeasurements(
      null,
      {
        inspectionHours: -1,
        routeLengthM: -2,
        indoorUnitCount: -3,
        heightWorkHours: -4,
      },
      {},
    );

    expect(result.inspectionHours).toBe(0);
    expect(result.routeLengthM).toBe(0);
    expect(result.indoorUnitCount).toBe(0);
    expect(result.heightWorkHours).toBe(0);
  });

  it('sums structured systems and their routes without inventing quantities', () => {
    const result = deriveClimaMeasurements(null, { climateProject: {
      version: 1, mode: 'professional', objectType: 'house', workType: 'new', locality: 'Chișinău', outsideCityKm: 18, inspectionHours: 1.5,
      systems: [
        { id: 's1', name: 'Dormitor', type: 'split', capacityKw: 3.5, refrigerant: 'r32', refrigerantChargeKg: 0.7, additionalRefrigerantKg: 0.1, indoorUnitCount: 1, outdoorUnitCount: 1, pumpCount: 0, installationIncluded: true, commissioningCount: 1, maintenanceCount: 0, access: 'balcony', powerSupplyConfirmed: true, drainTestConfirmed: true, leakTestConfirmed: true, vacuumConfirmed: true, certifiedOperatorConfirmed: true, routes: [{ id: 'r1', name: 'Traseu 1', refrigerantLengthM: 4.5, drainLengthM: 5, wallCoreDrillingCount: 1, heightWorkHours: 0, note: '' }] },
        { id: 's2', name: 'Living', type: 'multi_split', capacityKw: 7, refrigerant: 'r410a', refrigerantChargeKg: 1.8, additionalRefrigerantKg: 0.2, indoorUnitCount: 2, outdoorUnitCount: 1, pumpCount: 1, installationIncluded: true, commissioningCount: 1, maintenanceCount: 3, access: 'lift', powerSupplyConfirmed: true, drainTestConfirmed: true, leakTestConfirmed: true, vacuumConfirmed: true, certifiedOperatorConfirmed: true, routes: [{ id: 'r2', name: 'Traseu 1', refrigerantLengthM: 7, drainLengthM: 6, wallCoreDrillingCount: 2, heightWorkHours: 3, note: '' }, { id: 'r3', name: 'Traseu 2', refrigerantLengthM: 6, drainLengthM: 5, wallCoreDrillingCount: 1, heightWorkHours: 1, note: '' }] },
      ],
    } }, {});

    expect(result).toMatchObject({ inspectionHours: 1.5, travelKm: 18, routeLengthM: 17.5, drainLengthM: 16, wallCoreDrillingCount: 4, heightWorkHours: 4, indoorUnitCount: 3, outdoorUnitCount: 2, pumpCount: 1, commissioningCount: 2, maintenanceCount: 3, additionalRefrigerantKg: 0.3, climateSystemCount: 2 });
  });

  it('does not charge unit installation when a structured system only needs service', () => {
    const result = deriveClimaMeasurements(null, { climateProject: {
      version: 1, mode: 'simple', objectType: 'apartment', workType: 'service', locality: 'Bălți', outsideCityKm: 0, inspectionHours: 0,
      systems: [{ id: 's1', name: 'Service', type: 'split', capacityKw: 3.5, refrigerant: 'r32', refrigerantChargeKg: 0.7, additionalRefrigerantKg: 0, indoorUnitCount: 1, outdoorUnitCount: 1, pumpCount: 0, installationIncluded: false, commissioningCount: 0, maintenanceCount: 2, access: 'ground', powerSupplyConfirmed: false, drainTestConfirmed: false, leakTestConfirmed: false, vacuumConfirmed: false, certifiedOperatorConfirmed: true, routes: [] }],
    } }, {});

    expect(result.indoorUnitCount).toBe(0);
    expect(result.outdoorUnitCount).toBe(0);
    expect(result.routeLengthM).toBe(0);
    expect(result.maintenanceCount).toBe(2);
  });

  it('warns about an incomplete new installation', () => {
    const diagnostic = { climateProject: {
      version: 1, mode: 'simple', objectType: 'apartment', workType: 'new', locality: 'Chișinău', outsideCityKm: 0, inspectionHours: 0,
      systems: [{ id: 's1', name: 'Dormitor', type: 'split', capacityKw: 0, refrigerant: 'unknown', refrigerantChargeKg: 0, additionalRefrigerantKg: 0, indoorUnitCount: 2, outdoorUnitCount: 0, pumpCount: 0, installationIncluded: true, commissioningCount: 0, maintenanceCount: 0, access: 'lift', powerSupplyConfirmed: false, drainTestConfirmed: false, leakTestConfirmed: false, vacuumConfirmed: false, certifiedOperatorConfirmed: false, routes: [] }],
    } };
    const measurements = deriveClimaMeasurements(null, diagnostic, {});
    const warnings = runSanityChecks('clima', measurements, diagnostic, climaBlueprint);
    expect(warnings.map((warning) => warning.key)).toEqual(expect.arrayContaining(['climateCapacityMissing','climateUnitConfigurationInvalid','climateRouteMissing','climateDrainMissing','climateCommissioningMissing','climateRefrigerantUnknown','climatePlacementReviewMissing','climatePowerSupplyUnconfirmed','climateHeightAccessIncomplete']));
  });

  it('does not hide material waste inside climate pricing rules', () => {
    expect(climaBlueprint.pricingRules.every((rule) => rule.wastePct == null)).toBe(true);
  });
});
