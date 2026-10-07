import { deriveClimaMeasurements } from './climate-measurements.util';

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
});
