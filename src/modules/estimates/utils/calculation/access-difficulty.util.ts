import type {
  BlueprintAccessDifficultyImpact,
  EstimateBlueprintConfig,
} from '../../../../../prisma/estimates/estimate-blueprint-config.types';

export type AccessDifficultyLevel = 'easy' | 'medium' | 'difficult';

export function normalizeAccessDifficulty(raw: unknown): AccessDifficultyLevel {
  if (raw == null || raw === '') return 'easy';
  const normalized = String(raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
  if (normalized === 'difficult' || normalized === 'dificil' || normalized === 'hard') {
    return 'difficult';
  }
  if (normalized === 'medium' || normalized === 'mediu') return 'medium';
  return 'easy';
}

export const SITE_FLOOR_MEDIUM_FROM = 3;
export const SITE_FLOOR_DIFFICULT_FROM = 6;

export function resolveAccessDifficultyFromFloor(
  siteFloor: unknown,
): AccessDifficultyLevel | null {
  const floor = typeof siteFloor === 'number' ? siteFloor : Number(siteFloor);
  if (!Number.isFinite(floor) || floor < SITE_FLOOR_MEDIUM_FROM) return null;
  return floor >= SITE_FLOOR_DIFFICULT_FROM ? 'difficult' : 'medium';
}

export function resolveAccessDifficultyLevel(
  projectAccessDifficulty: unknown,
  diagnostic: Record<string, unknown> | null | undefined,
  siteFloor?: unknown,
): AccessDifficultyLevel {
  if (projectAccessDifficulty != null && projectAccessDifficulty !== '') {
    return normalizeAccessDifficulty(projectAccessDifficulty);
  }
  const fromDiagnostic = diagnostic?.accessDifficulty;
  if (fromDiagnostic != null && fromDiagnostic !== '') {
    return normalizeAccessDifficulty(fromDiagnostic);
  }
  return resolveAccessDifficultyFromFloor(siteFloor) ?? 'easy';
}

export function resolveAccessDifficultyLaborMultiplier(
  config: EstimateBlueprintConfig | null | undefined,
  level: AccessDifficultyLevel,
): number {
  const impact: BlueprintAccessDifficultyImpact | undefined = config?.accessDifficultyImpact;
  if (!impact) return 1.0;
  if (level === 'difficult') return Number.isFinite(impact.difficult) ? impact.difficult : 1.0;
  if (level === 'medium') return Number.isFinite(impact.medium) ? impact.medium : 1.0;
  return Number.isFinite(impact.easy) ? impact.easy : 1.0;
}

export function resolveAccessDifficultyMaterialMultiplier(
  config: EstimateBlueprintConfig | null | undefined,
  level: AccessDifficultyLevel,
): number {
  const impact = config?.accessDifficultyImpact;
  if (!impact?.appliesToMaterial) return 1.0;
  return resolveAccessDifficultyLaborMultiplier(config, level);
}
