import type {
  EstimateBlueprintConfig,
} from '../../../../../prisma/estimates/estimate-blueprint-config.types';
import { isCustomFieldActive, readEnabledWorkModules } from './work-modules.util';

const MAX_DEPENDENCY_ROUNDS = 5;

function isEmptyValue(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

export function applyBlueprintDefaults(
  config: EstimateBlueprintConfig | null | undefined,
  answers: Record<string, unknown>,
): Record<string, unknown> {
  const fields = config?.customFields;
  if (!config || !fields?.length) return answers;

  let current = answers;
  let mutated = false;

  for (let round = 0; round < MAX_DEPENDENCY_ROUNDS; round += 1) {
    const enabledModules = readEnabledWorkModules(current, config);
    let changedThisRound = false;

    for (const field of fields) {
      if (field.defaultValue === undefined) continue;
      if (field.defaultValue === 0) continue;
      if (!isEmptyValue(current[field.key])) continue;
      if (!isCustomFieldActive(field, config, enabledModules, current)) continue;

      if (!mutated) {
        current = { ...current };
        mutated = true;
      }
      current[field.key] = field.defaultValue;
      changedThisRound = true;
    }

    if (!changedThisRound) break;
  }

  return current;
}
