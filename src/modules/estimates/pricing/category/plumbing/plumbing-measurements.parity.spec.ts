import { deriveSantehnikaMeasurements } from './plumbing-measurements.util';
import {
  SANTEHNIKA_PARITY_VECTORS,
  assertNoNaNInMeasurements,
} from './santehnika-parity.vectors';

describe('santehnika derivation parity (API side)', () => {
  it.each(SANTEHNIKA_PARITY_VECTORS.map((v) => [v.label, v] as const))(
    '%s',
    (_label, vector) => {
      const measurements = deriveSantehnikaMeasurements(null, vector.diagnostic, {});

      assertNoNaNInMeasurements(measurements);
      for (const [key, expected] of Object.entries(vector.expected)) {
        expect([key, measurements[key]]).toEqual([key, expected]);
      }
    },
  );
});
