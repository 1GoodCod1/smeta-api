import { deriveElektrikaMeasurements } from './electrical-measurements.util';

describe('electrical measurements (elektrika)', () => {
  it('uses only quantities explicitly entered by the estimator', () => {
    const result = deriveElektrikaMeasurements(
      { rooms: [{ id: '1', name: 'Living', width: 4, height: 5 }], points: [] },
      {
        cableLengthM: 85,
        wallChasingM: 10,
        coreDrillingCount: 3,
        socketCount: 16,
        switchCount: 7,
        lightPointCount: 9,
        junctionBoxCount: 12,
        dedicatedLinesCount: 2,
      },
      {},
    );

    expect(result).toMatchObject({
      cableLengthM: 85,
      cableLengthMLabor: 85,
      wallChasingM: 10,
      coreDrillingCount: 3,
      socketCount: 16,
      switchCount: 7,
      lightPointCount: 9,
      junctionBoxCount: 12,
      electricPoints: 32,
      dedicatedLinesCount: 2,
      lowVoltageLineCount: 2,
    });
  });

  it('does not derive cable, devices or panel from room-plan data', () => {
    const result = deriveElektrikaMeasurements(
      {
        rooms: [{ id: '1', name: 'Living', width: 4, height: 5 }],
        points: [
          { id: '1', type: 'socket' },
          { id: '2', type: 'switch' },
          { id: '3', type: 'panel' },
        ],
      },
      {},
      { roomCount: 1 },
    );

    expect(result.cableLengthM).toBe(0);
    expect(result.socketCount).toBe(0);
    expect(result.switchCount).toBe(0);
    expect(result.panelCount).toBe(0);
  });

  it('charges cable demolition only for an existing installation marked for replacement', () => {
    const existing = deriveElektrikaMeasurements(null, {
      cableLengthM: 60,
      cableReplace: true,
    }, {});
    const newConstruction = deriveElektrikaMeasurements(null, {
      cableLengthM: 60,
      cableReplace: true,
      isNewConstruction: true,
    }, {});

    expect(existing.cableReplaceLengthM).toBe(60);
    expect(newConstruction.cableReplaceLengthM).toBe(0);
  });

  it('zeros chasing for installation before plastering', () => {
    const result = deriveElektrikaMeasurements(null, {
      isNewConstruction: true,
      wallChasingM: 20,
      coreDrillingCount: 4,
    }, {});

    expect(result.wallChasingM).toBe(0);
    expect(result.coreDrillingCount).toBe(4);
  });

  it('includes panel modules only when a panel is entered', () => {
    const withoutPanel = deriveElektrikaMeasurements(null, { panelCount: 0, panelModules: 24 }, {});
    const withPanel = deriveElektrikaMeasurements(null, { panelCount: 2, panelModules: 48 }, {});

    expect(withoutPanel.panelModules).toBe(0);
    expect(withPanel.panelCount).toBe(2);
    expect(withPanel.panelModules).toBe(48);
  });

  it('passes explicit equipment counts and fixed project/testing units', () => {
    const result = deriveElektrikaMeasurements(null, {
      stabilizerCount: 1,
      smartHomeCount: 5,
      groundingCount: 2,
    }, {});

    expect(result).toMatchObject({
      stabilizerCount: 1,
      smartHomeCount: 5,
      groundingCount: 2,
      projectUnits: 1,
      testingUnits: 1,
    });
  });

  it('derives a Lite project only from entered points and measured totals', () => {
    const result = deriveElektrikaMeasurements(null, {
      electricalProject: {
        version: 1,
        mode: 'simple',
        objectType: 'apartment',
        workType: 'replacement',
        scope: 'internal',
        locality: 'Chișinău',
        outsideCityKm: 0,
        supplyType: 'single_phase',
        contractedPowerKw: 7,
        measuredCableLengthM: 75,
        measuredChasingLengthM: 20,
        demolitionLengthM: 30,
        coreDrillingCount: 2,
        panelCount: 1,
        panelModules: 24,
        stabilizerCount: 0,
        groundingCount: 0,
        includeTesting: true,
        includeDocumentation: false,
        rooms: [{ id: 'kitchen', name: 'Кухня', type: 'kitchen', devices: [
          { id: 'sockets', type: 'socket', count: 6, includeInstallation: true, dedicatedLine: false, powerKw: 0 },
          { id: 'cooktop', type: 'cooktop', count: 1, includeInstallation: true, dedicatedLine: true, powerKw: 6 },
        ] }],
        circuits: [],
      },
    }, {});

    expect(result).toMatchObject({ cableLengthM: 75, wallChasingM: 20, cableReplaceLengthM: 30, socketCount: 6, lowVoltageLineCount: 1, panelCount: 1, panelModules: 24, testingUnits: 1, projectUnits: 0 });
  });

  it('uses explicit Pro circuits and never guesses cable length or section', () => {
    const result = deriveElektrikaMeasurements(null, {
      electricalProject: {
        version: 1,
        mode: 'professional',
        objectType: 'house', workType: 'new', scope: 'internal', locality: 'Orhei', outsideCityKm: 0,
        supplyType: 'three_phase', contractedPowerKw: 15, measuredCableLengthM: 999, measuredChasingLengthM: 999, demolitionLengthM: 999,
        coreDrillingCount: 0, panelCount: 0, panelModules: 0, stabilizerCount: 0, groundingCount: 0, includeTesting: false, includeDocumentation: true,
        rooms: [],
        circuits: [
          { id: '1', name: 'Prize', roomId: '', purpose: 'sockets', phase: 'l1', cableType: 'NYM', cableCores: 3, cableSectionMm2: 2.5, lengthM: 18, demolitionLengthM: 4, chasingLengthM: 10, wallMaterial: 'brick' },
          { id: '2', name: 'Plită', roomId: '', purpose: 'dedicated', phase: 'three_phase', cableType: 'NYM', cableCores: 5, cableSectionMm2: 4, lengthM: 12, demolitionLengthM: 0, chasingLengthM: 8, wallMaterial: 'brick' },
        ],
      },
    }, {});

    expect(result).toMatchObject({ cableLengthM: 30, cableLengthMLabor: 30, wallChasingM: 18, cableReplaceLengthM: 4, lowVoltageLineCount: 1, testingUnits: 0, projectUnits: 1 });
  });

  it('does not add a testing charge to a blank structured project', () => {
    const result = deriveElektrikaMeasurements(null, {
      electricalProject: {
        version: 1, mode: 'simple', objectType: 'apartment', workType: 'replacement', scope: 'internal', locality: 'Chișinău', outsideCityKm: 0,
        supplyType: 'unknown', contractedPowerKw: 0, measuredCableLengthM: 0, measuredChasingLengthM: 0, demolitionLengthM: 0, coreDrillingCount: 0,
        panelCount: 0, panelModules: 0, stabilizerCount: 0, groundingCount: 0, includeTesting: true, includeDocumentation: false,
        rooms: [], circuits: [],
      },
    }, {});

    expect(result.testingUnits).toBe(0);
  });
});
