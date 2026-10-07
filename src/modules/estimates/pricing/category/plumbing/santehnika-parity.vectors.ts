export type SantehnikaParityScenario = {
  label: string;
  diagnostic: Record<string, unknown>;
  expected: Partial<Record<string, number>>;
};

export const SANTEHNIKA_PARITY_VECTORS: SantehnikaParityScenario[] = [
  {
    label: 'empty inputs do not invent hidden quantities',
    diagnostic: {},
    expected: {
      pipeLengthM: 0,
      drainLengthM: 0,
      fittingsQty: 0,
      waterConnectionCount: 0,
      drainConnectionCount: 0,
      pipeReplaceLengthM: 0,
      drainReplaceLengthM: 0,
    },
  },
  {
    label: 'explicit water and drain quantities are preserved',
    diagnostic: {
      pipeLengthM: 27,
      drainLengthM: 10,
      waterConnectionCount: 7,
      drainConnectionCount: 5,
    },
    expected: {
      pipeLengthM: 27,
      pipeLengthMLabor: 27,
      fittingsQty: 22,
      drainLengthM: 10,
      drainLengthMLabor: 10,
      waterConnectionCount: 7,
      drainConnectionCount: 5,
    },
  },
  {
    label: 'replacement uses the same measured lengths',
    diagnostic: {
      pipeLengthM: 42,
      drainLengthM: 16,
      replacePipes: true,
      drainReplacement: true,
    },
    expected: {
      pipeReplaceLengthM: 42,
      drainReplaceLengthM: 16,
    },
  },
  {
    label: 'new construction suppresses all demolition quantities',
    diagnostic: {
      pipeLengthM: 42,
      drainLengthM: 16,
      replacePipes: true,
      drainReplacement: true,
      isNewConstruction: true,
    },
    expected: {
      pipeReplaceLengthM: 0,
      drainReplaceLengthM: 0,
    },
  },
  {
    label: 'fixture counts remain independent',
    diagnostic: {
      toiletCount: 2,
      basinCount: 3,
      showerBathCount: 1,
      mixerCount: 4,
      applianceConnectionCount: 2,
      riserReplacementCount: 1,
    },
    expected: {
      toiletCount: 2,
      basinCount: 3,
      showerBathCount: 1,
      mixerCount: 4,
      applianceConnectionCount: 2,
      riserReplacementCount: 1,
      plumbingTestCount: 1,
    },
  },
];

export function assertNoNaNInMeasurements(measurements: Record<string, number>): void {
  for (const [key, value] of Object.entries(measurements)) {
    if (Number.isNaN(value)) throw new Error(`measurement ${key} is NaN`);
  }
}
