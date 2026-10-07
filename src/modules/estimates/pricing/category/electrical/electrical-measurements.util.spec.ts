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
});
