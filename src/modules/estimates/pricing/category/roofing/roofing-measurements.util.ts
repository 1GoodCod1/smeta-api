import type { Plan2dData } from '../../plan2d.types';
import { round2 } from '../../../estimate.constants';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import {
  computeDefaultGutterLength,
  computeRectangularRoofBaseArea,
  computeRectangularRoofPerimeter,
  computeRidgeLength,
  computeRoofAreaFromSlope,
  computeRoofSlopeCoefficient,
  deriveValleyLengthFromShape,
  getPrimaryRoofDimensions,
  getRoofInteractiveDrawingReasons,
  inferRoofShapeFromPlan,
  shouldRequireRoofManualReview,
} from './roof-geometry.util';

export {
  computeRoofAreaFromSlope,
  computeRoofSlopeCoefficient,
  deriveValleyLengthFromShape,
  shouldRequireRoofManualReview,
} from './roof-geometry.util';

function positiveNumber(record: Record<string, unknown> | null | undefined, key: string): number | undefined {
  const value = readNumber(record, key);
  return value != null && value > 0 ? value : undefined;
}

function enabledModules(record: Record<string, unknown> | null | undefined): ReadonlySet<string> {
  const raw = record?.enabledWorkModules;
  return new Set(Array.isArray(raw) ? raw.filter((value): value is string => typeof value === 'string') : []);
}

export function deriveAcoperisMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  _overrides?: unknown,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  const pointsCount = (type: string) => plan2d?.points?.filter((point) => point.type === type).length ?? 0;
  const modules = enabledModules(diagnostic);

  const explicitWidth = positiveNumber(diagnostic, 'roofWidthM');
  const explicitLength = positiveNumber(diagnostic, 'roofLengthM');
  const hasExactDimensions = explicitWidth != null && explicitLength != null;
  const suppliedBaseArea = positiveNumber(diagnostic, 'baseArea') ?? measurements.baseArea ?? measurements.totalFloorArea ?? 0;
  const baseArea = explicitWidth && explicitLength ? round2(explicitWidth * explicitLength) : Math.max(0, suppliedBaseArea);
  const roofSlope = Math.min(75, Math.max(0, readNumber(diagnostic, 'roofSlope') ?? 30));
  const roofShape =
    diagnostic?.roofShape ?? inferRoofShapeFromPlan(plan2d) ?? 'rectangle';
  const roofOverhangM = Math.max(0, readNumber(diagnostic, 'roofOverhangM') ?? plan2d?.globalParameters?.roofOverhangM ?? 0.4);
  const planRoof = getPrimaryRoofDimensions(plan2d, baseArea);
  const primaryRoof = {
    width: hasExactDimensions ? explicitWidth : planRoof.width,
    length: hasExactDimensions ? explicitLength : planRoof.length,
    roofType: String(diagnostic?.roofType ?? planRoof.roofType ?? 'gable'),
  };
  const geometricBaseArea = baseArea > 0
    ? computeRectangularRoofBaseArea(primaryRoof.width, primaryRoof.length, roofOverhangM)
    : 0;

  measurements.baseArea = baseArea;
  measurements.roofWidthM = primaryRoof.width;
  measurements.roofLengthM = primaryRoof.length;
  measurements.roofSlope = roofSlope;
  measurements.roofOverhangM = roofOverhangM;
  measurements.roofSlopeCoefficient = computeRoofSlopeCoefficient(roofSlope);

  measurements.roofArea = computeRoofAreaFromSlope(geometricBaseArea, roofSlope);
  measurements.coveringAreaQty = measurements.roofArea;
  measurements.membraneAreaQty = measurements.roofArea;
  measurements.timberVolumeM3 = positiveNumber(diagnostic, 'timberVolumeM3') ?? 0;

  measurements.valleyLengthM = positiveNumber(diagnostic, 'valleyLengthM') ?? 0;
  measurements.wallIntersectionLengthM = positiveNumber(diagnostic, 'wallIntersectionLengthM') ?? 0;

  // Explicit width/length are more accurate than a square inferred from area.
  // Previously they were ignored for soffits whenever no 2D room was supplied.
  const hasUsablePrimaryDimensions = primaryRoof.width > 0 && primaryRoof.length > 0;
  const perimeterEstimate = hasUsablePrimaryDimensions
    ? computeRectangularRoofPerimeter(primaryRoof.width, primaryRoof.length, roofOverhangM)
    : round2(Math.sqrt(baseArea) * 4);
  const planGutterLength = plan2d?.globalParameters?.roofGutterLengthM;
  const manualGutterLength = positiveNumber(diagnostic, 'gutterLengthM') ??
    (typeof planGutterLength === 'number' && planGutterLength > 0 ? planGutterLength : undefined);
  measurements.gutterLengthM =
    manualGutterLength ?? computeDefaultGutterLength({ ...primaryRoof, overhangM: roofOverhangM });
  measurements.downpipeLengthM = positiveNumber(diagnostic, 'downpipeLengthM') ?? 0;

  measurements.ridgeLengthM =
    positiveNumber(diagnostic, 'ridgeLengthM') ??
    computeRidgeLength({
      width: primaryRoof.width,
      length: primaryRoof.length,
      roofType: primaryRoof.roofType,
      overhangM: roofOverhangM,
    });
  measurements.soffitLengthM =
    positiveNumber(diagnostic, 'soffitLengthM') ?? perimeterEstimate;
  measurements.roofDripEdgeLengthM =
    positiveNumber(diagnostic, 'roofDripEdgeLengthM') ?? measurements.gutterLengthM;

  measurements.chimneyCount =
    positiveNumber(diagnostic, 'chimneyCount') ?? Math.max(0, pointsCount('chimney'));
  measurements.skylightCount = Math.max(
    0,
    positiveNumber(diagnostic, 'skylightCount') ?? pointsCount('skylight'),
  );

  measurements.oldRoofRemovalArea = modules.has('demolition') ? measurements.roofArea : 0;
  measurements.demolitionArea = measurements.oldRoofRemovalArea;
  measurements.wasteRemovalArea = measurements.oldRoofRemovalArea;

  measurements.insulationArea = modules.has('insulation') ? measurements.roofArea : 0;
  measurements.insulationThicknessMm = readNumber(diagnostic, 'insulationThicknessMm') ?? 150;
  measurements.insulationVolumeM3 = modules.has('insulation')
    ? round2(measurements.insulationArea * measurements.insulationThicknessMm / 1000)
    : 0;

  const snowGuardLengthM = positiveNumber(diagnostic, 'snowGuardLengthM') ?? 0;
  const snowGuardRows = Math.max(1, readNumber(diagnostic, 'snowGuardRows') ?? 1);
  measurements.snowGuardLengthM = snowGuardLengthM;
  measurements.snowGuardRows = snowGuardRows;
  measurements.snowGuardTotalM = round2(snowGuardLengthM * snowGuardRows);
  const buildingHeightM = readNumber(diagnostic, 'buildingHeightM') ?? 0;
  measurements.buildingHeightM = buildingHeightM;
  measurements.scaffoldingLengthM = modules.has('scaffolding')
    ? positiveNumber(diagnostic, 'scaffoldingLengthM') ?? 0
    : 0;
  measurements.scaffoldingArea = round2(measurements.scaffoldingLengthM * buildingHeightM);
  measurements.requiresManualReview = shouldRequireRoofManualReview(roofSlope, roofShape) ? 1 : 0;
  const interactiveDrawingReasons = getRoofInteractiveDrawingReasons({
    plan2d,
    roofSlopeDegrees: roofSlope,
    roofShape,
    valleyLengthM: measurements.valleyLengthM,
    wallIntersectionLengthM: measurements.wallIntersectionLengthM,
    chimneyCount: measurements.chimneyCount,
    skylightCount: measurements.skylightCount,
  });
  measurements.requiresInteractiveDrawing = interactiveDrawingReasons.length > 0 ? 1 : 0;
  measurements.roofGeometryComplexityScore = interactiveDrawingReasons.length;

  return measurements;
}
