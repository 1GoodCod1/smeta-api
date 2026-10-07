import type { EstimateBlueprintConfig } from '../../../../../prisma/estimates/estimate-blueprint-config.types';

export function resolveStageModuleKey(
  stageCode: string | undefined,
  defaultModuleKey: string | undefined,
  config: EstimateBlueprintConfig | null | undefined,
  enabledModules: string[],
): string | undefined {
  if (!defaultModuleKey || enabledModules.includes(defaultModuleKey)) return defaultModuleKey;
  if (!stageCode) return defaultModuleKey;
  return config?.workModules?.find(
    (module) => enabledModules.includes(module.key) && module.stageCodes.includes(stageCode),
  )?.key ?? defaultModuleKey;
}

export function isStageDefaultLaborChargeable(
  definition: { code?: string; optional?: boolean; moduleKey?: string } | undefined,
  enabledModules: string[],
  config: EstimateBlueprintConfig,
  measurements: Record<string, number>,
): boolean {
  const moduleKey = resolveStageModuleKey(
    definition?.code,
    definition?.moduleKey,
    config,
    enabledModules,
  );
  if (moduleKey && !enabledModules.includes(moduleKey)) return false;

  const required = moduleKey
    ? config.workModules?.find((module) => module.key === moduleKey)?.requiresQtyKeys
    : undefined;
  return !required?.length || required.some((key) => (measurements[key] ?? 0) > 0);
}
