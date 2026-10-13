import { deriveSantehnikaMeasurements } from './plumbing-measurements.util';

describe('plumbing measurements (santehnika)', () => {
  it('uses only quantities explicitly entered by the estimator', () => {
    const result = deriveSantehnikaMeasurements(
      { rooms: [{ id: '1', name: 'Baie', width: 4, height: 3 }], points: [] },
      {
        pipeLengthM: 28,
        drainLengthM: 17,
        waterConnectionCount: 6,
        drainConnectionCount: 4,
      },
      { roomCount: 3 },
    );

    expect(result.pipeLengthM).toBe(28);
    expect(result.drainLengthM).toBe(17);
    expect(result.fittingsQty).toBe(Math.ceil(28 * 0.8));
    expect(result.waterConnectionCount).toBe(6);
    expect(result.drainConnectionCount).toBe(4);
  });

  it('does not derive pipe lengths or points from rooms and plan points', () => {
    const result = deriveSantehnikaMeasurements(
      {
        rooms: [{ id: '1', name: 'Baie', width: 4, height: 3 }],
        points: [{ id: '1', type: 'water' }, { id: '2', type: 'drain' }],
      },
      {},
      { roomCount: 1 },
    );

    expect(result.pipeLengthM).toBe(0);
    expect(result.drainLengthM).toBe(0);
    expect(result.waterConnectionCount).toBe(0);
    expect(result.drainConnectionCount).toBe(0);
  });

  it('adds replacement quantities only for existing installations', () => {
    const existing = deriveSantehnikaMeasurements(null, {
      pipeLengthM: 20,
      drainLengthM: 12,
      replacePipes: true,
      drainReplacement: true,
    }, {});
    const newConstruction = deriveSantehnikaMeasurements(null, {
      pipeLengthM: 20,
      drainLengthM: 12,
      replacePipes: true,
      drainReplacement: true,
      isNewConstruction: true,
    }, {});

    expect(existing.pipeReplaceLengthM).toBe(20);
    expect(existing.drainReplaceLengthM).toBe(12);
    expect(newConstruction.pipeReplaceLengthM).toBe(0);
    expect(newConstruction.drainReplaceLengthM).toBe(0);
  });

  it('passes explicit fixture quantities to their own pricing lines', () => {
    const result = deriveSantehnikaMeasurements(null, {
      toiletCount: 2,
      basinCount: 3,
      showerBathCount: 1,
      mixerCount: 4,
      applianceConnectionCount: 2,
      waterHeaterCount: 1,
      filterSystemCount: 1,
    }, {});

    expect(result).toMatchObject({
      toiletCount: 2,
      basinCount: 3,
      showerBathCount: 1,
      mixerCount: 4,
      applianceConnectionCount: 2,
      waterHeaterCount: 1,
      filterSystemCount: 1,
      plumbingTestCount: 1,
    });
  });

  it('derives a structured Lite/Pro project without activating legacy pricing quantities', () => {
    const result = deriveSantehnikaMeasurements(null, {
      plumbingProject: {
        version: 1,
        mode: 'professional',
        objectType: 'house',
        workType: 'replacement',
        locality: 'Chișinău',
        outsideCityKm: 12,
        waterSource: 'central',
        sewerType: 'central',
        hotWaterSource: 'boiler',
        includeTesting: true,
        includeFlushing: true,
        zones: [{
          id: 'bathroom-1',
          name: 'Baie',
          type: 'bathroom',
          fixtures: [{ id: 'basin-1', type: 'basin', count: 2, includeInstallation: true, includeConnections: true, includeMixer: true }],
          routes: [
            { id: 'cold-1', system: 'cold', lengthM: 10, material: 'ppr', diameterMm: 20, installation: 'concealed', wallMaterial: 'brick', fittingsCount: 8, demolitionLengthM: 4 },
            { id: 'drain-1', system: 'drain', lengthM: 6, material: 'pvc', diameterMm: 50, installation: 'exposed', wallMaterial: 'none', fittingsCount: 0, demolitionLengthM: 2 },
          ],
        }],
      },
    }, {});

    expect(result).toMatchObject({
      pipePprLengthM: 10,
      detailedPipeLengthM: 10,
      drainSmallLengthM: 6,
      detailedDrainLengthM: 6,
      detailedFittingsQty: 8,
      detailedWaterConnectionCount: 4,
      detailedDrainConnectionCount: 2,
      detailedBasinCount: 2,
      detailedMixerCount: 2,
      wallChasingBrickM: 10,
      waterDemolitionLengthM: 4,
      drainDemolitionLengthM: 2,
      travelKm: 12,
      waterTestCount: 1,
      drainTestCount: 1,
      flushingCount: 1,
      pipeLengthM: 0,
      drainLengthM: 0,
      fittingsQty: 0,
      waterConnectionCount: 0,
      drainConnectionCount: 0,
    });
  });

  it('does not emit a plumbing-specific access multiplier — access is applied from the blueprint', () => {
    const result = deriveSantehnikaMeasurements(null, { accessDifficulty: 'dificil' }, {});
    expect(result.complexityMultiplier).toBeUndefined();
  });
});
