import {
  computeRoofAreaFromSlope,
  deriveAcoperisMeasurements,
  deriveValleyLengthFromShape,
  shouldRequireRoofManualReview,
} from './roofing-measurements.util';

describe('roofing measurements (acoperis)', () => {
  it('computes roof area from the real slope without hidden wastage or a steep-roof cap', () => {
    for (const slope of [30, 60, 74, 75]) {
      const expected = round2(100 / Math.cos((slope * Math.PI) / 180));
      expect(computeRoofAreaFromSlope(100, slope)).toBe(expected);
    }
  });

  it('uses real geometry for a 10x8 gable roof', () => {
    const result = deriveAcoperisMeasurements(
      null,
      {
        baseArea: 80,
        roofWidthM: 8,
        roofLengthM: 10,
        roofSlope: 30,
        roofType: 'gable',
        roofShape: 'rectangle',
      },
      {},
    );

    expect(result.ridgeLengthM).toBe(10.8);
    expect(result.gutterLengthM).toBe(21.6);
    expect(result.roofArea).toBe(round2((8.8 * 10.8) / Math.cos((30 * Math.PI) / 180)));
    expect(result.soffitLengthM).toBe(39.2);
  });

  it('uses the correct gutter and ridge geometry for shed and hip roofs', () => {
    const common = {
      baseArea: 80,
      roofWidthM: 8,
      roofLengthM: 10,
      roofSlope: 0,
      roofOverhangM: 0.4,
    };

    const shed = deriveAcoperisMeasurements(null, { ...common, roofType: 'shed' }, {});
    expect(shed.ridgeLengthM).toBe(0);
    expect(shed.gutterLengthM).toBe(10.8);

    const hip = deriveAcoperisMeasurements(null, { ...common, roofType: 'hip' }, {});
    expect(hip.ridgeLengthM).toBe(2);
    expect(hip.gutterLengthM).toBe(39.2);
  });

  it('never invents timber, valleys, wall junctions, downpipes or snow guards', () => {
    const result = deriveAcoperisMeasurements(
      null,
      {
        baseArea: 100,
        roofSlope: 30,
        roofShape: 'complex',
        enabledWorkModules: ['timber_structure', 'valleys', 'wall_flashing', 'gutters', 'snow_guards'],
      },
      {},
    );

    expect(result).toMatchObject({
      timberVolumeM3: 0,
      valleyLengthM: 0,
      wallIntersectionLengthM: 0,
      downpipeLengthM: 0,
      snowGuardLengthM: 0,
      snowGuardTotalM: 0,
    });
  });

  it('copies explicit estimator measurements with their physical meaning unchanged', () => {
    const result = deriveAcoperisMeasurements(
      null,
      {
        baseArea: 80,
        timberVolumeM3: 5.25,
        valleyLengthM: 14,
        wallIntersectionLengthM: 7,
        downpipeLengthM: 18,
        snowGuardLengthM: 12,
        snowGuardRows: 2,
        scaffoldingLengthM: 28,
        buildingHeightM: 6,
        insulationThicknessMm: 200,
        enabledWorkModules: ['demolition', 'insulation', 'scaffolding'],
      },
      {},
    );

    expect(result.timberVolumeM3).toBe(5.25);
    expect(result.valleyLengthM).toBe(14);
    expect(result.wallIntersectionLengthM).toBe(7);
    expect(result.downpipeLengthM).toBe(18);
    expect(result.snowGuardTotalM).toBe(24);
    expect(result.scaffoldingLengthM).toBe(28);
    expect(result.scaffoldingArea).toBe(168);
    expect(result.oldRoofRemovalArea).toBe(result.roofArea);
    expect(result.insulationArea).toBe(result.roofArea);
    expect(result.insulationVolumeM3).toBe(round2(result.roofArea * 0.2));
  });

  it('does not activate demolition, insulation or scaffolding from stale field values', () => {
    const result = deriveAcoperisMeasurements(
      null,
      { baseArea: 80, scaffoldingLengthM: 40 },
      {},
    );

    expect(result.oldRoofRemovalArea).toBe(0);
    expect(result.insulationArea).toBe(0);
    expect(result.scaffoldingLengthM).toBe(0);
  });

  it('uses plan points when an explicit count is left at zero', () => {
    const result = deriveAcoperisMeasurements(
      {
        rooms: [],
        points: [
          { id: 'c1', type: 'chimney', x: 0, y: 0 },
          { id: 's1', type: 'skylight', x: 0, y: 0 },
        ],
      },
      { baseArea: 80, chimneyCount: 0, skylightCount: 0 },
      {},
    );

    expect(result.chimneyCount).toBe(1);
    expect(result.skylightCount).toBe(1);
  });

  it('does not derive fictional valley lengths from the shape', () => {
    expect(deriveValleyLengthFromShape('rectangle')).toBe(0);
    expect(deriveValleyLengthFromShape('l-shape')).toBe(0);
    expect(deriveValleyLengthFromShape('complex')).toBe(0);
    expect(deriveValleyLengthFromShape('complex', 30)).toBe(30);
  });

  it('flags manual review for high slope or complex shape', () => {
    expect(shouldRequireRoofManualReview(45, 'rectangle')).toBe(false);
    expect(shouldRequireRoofManualReview(61, 'rectangle')).toBe(true);
    expect(shouldRequireRoofManualReview(30, 'complex')).toBe(true);
  });
});

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
