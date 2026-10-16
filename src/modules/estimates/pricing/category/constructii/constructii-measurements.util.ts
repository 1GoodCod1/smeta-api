import type { Plan2dData } from '../../plan2d.types';
import { readNumber, type MeasurementMap } from '../category-shared.util';
import { readConstructionProject } from './construction-project';

const FIELDS_BY_MODULE = {
  engineering: ['siteSurveyHours', 'settingOutHours', 'structuralDesignHours', 'technicalDocumentationSetCount'],
  site_setup: ['siteSetupHours', 'temporaryFenceLengthM', 'temporaryUtilityPointCount', 'siteLogisticsCost'],
  demolition: ['concreteDemolitionM3', 'masonryDemolitionM3', 'demolitionWasteM3'],
  site_clearance: ['siteClearanceAreaM2', 'topsoilStripM3', 'vegetationWasteM3'],
  excavation: ['mechanicalExcavationM3', 'manualExcavationM3', 'soilHaulageM3', 'backfillM3', 'compactionM3'],
  subbase: ['geotextileAreaM2', 'aggregateSubbaseM3', 'blindingConcreteM3'],
  foundations: ['foundationFormworkAreaM2', 'foundationConcreteM3', 'foundationRebarKg', 'foundationAnchorCount'],
  piles: ['pileLengthM', 'pileCount', 'pileHeadCount'],
  basement: ['basementWallFormworkM2', 'basementWallConcreteM3', 'basementWallRebarKg'],
  waterproofing: ['horizontalWaterproofingM2', 'verticalWaterproofingM2', 'protectionMembraneM2'],
  drainage: ['perimeterDrainLengthM', 'drainageAggregateM3', 'inspectionChamberCount'],
  ground_floor: ['groundFloorInsulationM2', 'vaporBarrierAreaM2', 'groundFloorConcreteM3', 'groundFloorRebarKg'],
  concrete_frame: ['frameFormworkM2', 'frameConcreteM3', 'frameRebarKg', 'structuralEmbeddedPartCount'],
  slabs: ['slabFormworkM2', 'slabConcreteM3', 'slabRebarKg'],
  precast: ['precastSlabAreaM2', 'precastBeamCount', 'precastColumnCount', 'precastJointCount'],
  masonry: ['exteriorMasonryM3', 'interiorMasonryM3', 'lintelLengthM', 'masonryReinforcementKg'],
  stairs: ['stairFormworkM2', 'stairConcreteM3', 'stairRebarKg', 'precastStairFlightCount'],
  retaining_walls: ['retainingWallFormworkM2', 'retainingWallConcreteM3', 'retainingWallRebarKg', 'weepHoleCount'],
  roof_structure: ['roofStructuralTimberM3', 'roofStructuralSteelKg', 'roofDeckAreaM2'],
  rough_utilities: ['siteWaterPipeLengthM', 'siteSewerPipeLengthM', 'electricalDuctLengthM', 'utilityChamberCount'],
  quality_control: ['concreteTestCount', 'compactionTestCount', 'weldTestCount', 'asBuiltSurveyHours', 'specialistSubcontractCost'],
  equipment: ['excavatorHours', 'concretePumpHours', 'craneHours', 'liftingEquipmentHours', 'constructionEquipmentCost'],
  logistics: ['materialDeliveryTripCount', 'constructionWasteM3', 'materialHandlingHours'],
  handover: ['punchListHours', 'asBuiltDocumentationSetCount', 'handoverHours'],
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

export function deriveConstructiiMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  const enabled = readConstructionProject(diagnostic?.constructionProject)
    ? new Set<string>()
    : enabledModules(diagnostic);
  void plan2d;
  
  for (const [moduleKey, fieldKeys] of Object.entries(FIELDS_BY_MODULE)) {
    const active = enabled.has(moduleKey);
    for (const fieldKey of fieldKeys) {
      measurements[fieldKey] = active ? positiveNumber(diagnostic, fieldKey) : 0;
    }
  }

  return measurements;
}
