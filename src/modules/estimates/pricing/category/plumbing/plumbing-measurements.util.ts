import type { Plan2dData } from '../../plan2d.types';
import { readNumber, readBoolean, type MeasurementMap } from '../category-shared.util';
import type { CompanyPricingModifiers } from '../../../../../../prisma/estimates/estimate-pricing-modifiers';
import { FIXTURE_CONNECTIONS, readPlumbingProject, type PlumbingFixtureType } from './plumbing-project';

const FIXTURE_QTY_KEYS: Record<PlumbingFixtureType, string> = {
  toilet_floor: 'floorToiletCount',
  toilet_wall: 'wallToiletCount',
  bidet: 'bidetCount',
  basin: 'detailedBasinCount',
  kitchen_sink: 'kitchenSinkCount',
  bath: 'bathCount',
  shower_cabin: 'showerCabinCount',
  shower_tray: 'showerTrayCount',
  mixer: 'detailedMixerCount',
  washing_machine: 'washingMachineCount',
  dishwasher: 'dishwasherCount',
  boiler: 'detailedWaterHeaterCount',
  filter: 'detailedFilterCount',
  water_meter: 'waterMeterCount',
  pump: 'waterPumpCount',
};

function deriveStructuredProject(
  measurements: MeasurementMap,
  diagnostic: Record<string, unknown> | null | undefined,
): boolean {
  const project = readPlumbingProject(diagnostic?.plumbingProject);
  if (!project) return false;

  const resetKeys = [
    ...Object.values(FIXTURE_QTY_KEYS),
    'pipePprLengthM', 'pipePexLengthM', 'pipeMultilayerLengthM', 'pipeCopperLengthM', 'pipeOtherLengthM',
    'waterExposedLengthM', 'waterConcealedLengthM', 'waterDemolitionLengthM',
    'drainSmallLengthM', 'drain110LengthM', 'drainExposedLengthM', 'drainConcealedLengthM', 'drainDemolitionLengthM',
    'detailedFittingsQty', 'detailedWaterConnectionCount', 'detailedDrainConnectionCount',
    'fittingsQty', 'waterConnectionCount', 'drainConnectionCount',
    'wallChasingBrickM', 'wallChasingConcreteM', 'wallChasingBcaM', 'wallChasingDrywallM',
  ];
  for (const key of resetKeys) measurements[key] = 0;

  for (const zone of project.zones) {
    for (const fixture of zone.fixtures) {
      const count = Math.max(0, fixture.count);
      if (fixture.includeInstallation) {
        measurements[FIXTURE_QTY_KEYS[fixture.type]] += count;
      }
      if (fixture.includeConnections) {
        measurements.detailedWaterConnectionCount += FIXTURE_CONNECTIONS[fixture.type].water * count;
        measurements.detailedDrainConnectionCount += FIXTURE_CONNECTIONS[fixture.type].drain * count;
      }
      if (fixture.includeMixer && fixture.type !== 'mixer') {
        measurements.detailedMixerCount += count;
      }
    }

    for (const route of zone.routes) {
      const length = Math.max(0, route.lengthM);
      const demolition = Math.max(0, route.demolitionLengthM);
      if (route.system === 'drain') {
        if (route.diameterMm >= 90) measurements.drain110LengthM += length;
        else measurements.drainSmallLengthM += length;
        measurements[route.installation === 'concealed' ? 'drainConcealedLengthM' : 'drainExposedLengthM'] += length;
        measurements.drainDemolitionLengthM += demolition;
      } else {
        const materialKey = route.material === 'ppr' ? 'pipePprLengthM'
          : route.material === 'pex' ? 'pipePexLengthM'
          : route.material === 'multilayer' ? 'pipeMultilayerLengthM'
          : route.material === 'copper' ? 'pipeCopperLengthM'
          : 'pipeOtherLengthM';
        measurements[materialKey] += length;
        measurements[route.installation === 'concealed' ? 'waterConcealedLengthM' : 'waterExposedLengthM'] += length;
        measurements.waterDemolitionLengthM += demolition;
        measurements.detailedFittingsQty += route.fittingsCount;
      }

      if (route.installation === 'concealed' && route.wallMaterial !== 'none') {
        const wallKey = route.wallMaterial === 'brick' ? 'wallChasingBrickM'
          : route.wallMaterial === 'concrete' ? 'wallChasingConcreteM'
          : route.wallMaterial === 'bca' ? 'wallChasingBcaM'
          : 'wallChasingDrywallM';
        measurements[wallKey] += length;
      }
    }
  }

  measurements.detailedPipeLengthM = measurements.pipePprLengthM + measurements.pipePexLengthM
    + measurements.pipeMultilayerLengthM + measurements.pipeCopperLengthM + measurements.pipeOtherLengthM;
  measurements.pipeLengthM = 0;
  measurements.pipeLengthMLabor = 0;
  measurements.pipeReplaceLengthM = 0;
  measurements.detailedDrainLengthM = measurements.drainSmallLengthM + measurements.drain110LengthM;
  measurements.drainLengthM = 0;
  measurements.drainLengthMLabor = 0;
  measurements.drainReplaceLengthM = 0;
  measurements.wallChasingM = 0;

  // Disable legacy combined fixture lines. Detailed rules below price each real type.
  measurements.toiletCount = 0;
  measurements.basinCount = 0;
  measurements.showerBathCount = 0;
  measurements.mixerCount = 0;
  measurements.applianceConnectionCount = 0;
  measurements.waterHeaterCount = 0;
  measurements.filterSystemCount = 0;
  measurements.riserReplacementCount = 0;

  measurements.travelKm = project.outsideCityKm;
  measurements.serviceCallCount = 0;
  measurements.waterTestCount = project.includeTesting && (measurements.detailedPipeLengthM > 0 || measurements.detailedWaterConnectionCount > 0) ? 1 : 0;
  measurements.drainTestCount = project.includeTesting && (measurements.detailedDrainLengthM > 0 || measurements.detailedDrainConnectionCount > 0) ? 1 : 0;
  measurements.flushingCount = project.includeFlushing && measurements.detailedPipeLengthM > 0 ? 1 : 0;
  measurements.plumbingTestCount = 0;
  return true;
}

export function deriveSantehnikaMeasurements(
  plan2d: Plan2dData | null | undefined,
  diagnostic: Record<string, unknown> | null | undefined,
  base: MeasurementMap,
  overrides?: CompanyPricingModifiers | null,
): MeasurementMap {
  const measurements: MeasurementMap = { ...base };
  void plan2d;
  void overrides;

  if (deriveStructuredProject(measurements, diagnostic)) return measurements;

  const pipeLengthM = Math.max(0, readNumber(diagnostic, 'pipeLengthM') ?? 0);
  const drainLengthM = Math.max(0, readNumber(diagnostic, 'drainLengthM') ?? 0);
  const replacePipes = readBoolean(diagnostic, 'replacePipes');
  const drainReplacement = readBoolean(diagnostic, 'drainReplacement');
  const isNewConstruction = readBoolean(diagnostic, 'isNewConstruction');
  const wallChasingM = readNumber(diagnostic, 'wallChasingM') ?? 0;

  measurements.pipeLengthM = pipeLengthM;
  measurements.pipeLengthMLabor = pipeLengthM;
  measurements.pipeReplaceLengthM = !isNewConstruction && replacePipes ? pipeLengthM : 0;
  measurements.fittingsQty = Math.ceil(pipeLengthM * 0.8);
  measurements.waterConnectionCount = Math.max(0, readNumber(diagnostic, 'waterConnectionCount') ?? 0);

  measurements.drainLengthM = drainLengthM;
  measurements.drainLengthMLabor = drainLengthM;
  measurements.drainReplaceLengthM = !isNewConstruction && drainReplacement ? drainLengthM : 0;
  measurements.drainConnectionCount = Math.max(0, readNumber(diagnostic, 'drainConnectionCount') ?? 0);
  measurements.riserReplacementCount = Math.max(0, readNumber(diagnostic, 'riserReplacementCount') ?? 0);

  measurements.waterHeaterCount = Math.max(0, readNumber(diagnostic, 'waterHeaterCount') ?? 0);
  measurements.filterSystemCount = Math.max(0, readNumber(diagnostic, 'filterSystemCount') ?? 0);
  measurements.toiletCount = Math.max(0, readNumber(diagnostic, 'toiletCount') ?? 0);
  measurements.basinCount = Math.max(0, readNumber(diagnostic, 'basinCount') ?? 0);
  measurements.showerBathCount = Math.max(0, readNumber(diagnostic, 'showerBathCount') ?? 0);
  measurements.mixerCount = Math.max(0, readNumber(diagnostic, 'mixerCount') ?? 0);
  measurements.applianceConnectionCount = Math.max(0, readNumber(diagnostic, 'applianceConnectionCount') ?? 0);
  measurements.wallChasingM = wallChasingM > 0 ? wallChasingM : 0;
  measurements.plumbingTestCount = 1;

  return measurements;
}
