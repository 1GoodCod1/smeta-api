export type PricingModifierDef = {
  key: string;
  categorySlug: string;
  group: string;
  label: { ro: string; ru: string };
  defaultPct: number;
};

export const PRICING_MODIFIERS: readonly PricingModifierDef[] = [
  // ---- lucrari-finisaj ----
  { key: 'finishing.surfaceCondition.old', categorySlug: 'lucrari-finisaj', group: 'Stare suprafață', label: { ro: 'Suprafață veche', ru: 'Старая поверхность' }, defaultPct: 15 },
  { key: 'finishing.surfaceCondition.very_bad', categorySlug: 'lucrari-finisaj', group: 'Stare suprafață', label: { ro: 'Suprafață foarte deteriorată', ru: 'Сильно повреждённая поверхность' }, defaultPct: 35 },
  { key: 'finishing.finishLevel.premium', categorySlug: 'lucrari-finisaj', group: 'Nivel finisaj', label: { ro: 'Finisaj premium', ru: 'Премиум-отделка' }, defaultPct: 15 },

  // ---- santehnika ----
  { key: 'santehnika.pipeMaterial.multistrat', categorySlug: 'santehnika', group: 'Material țevi', label: { ro: 'Multistrat', ru: 'Металлопластик' }, defaultPct: 15 },
  { key: 'santehnika.pipeMaterial.pex', categorySlug: 'santehnika', group: 'Material țevi', label: { ro: 'PEX', ru: 'PEX' }, defaultPct: 20 },
  { key: 'santehnika.pipeMaterial.cupru', categorySlug: 'santehnika', group: 'Material țevi', label: { ro: 'Cupru', ru: 'Медь' }, defaultPct: 45 },

  // ---- elektrika ----
  { key: 'elektrika.wallMaterial.bca', categorySlug: 'elektrika', group: 'Material perete', label: { ro: 'BCA / beton celular', ru: 'Газобетон' }, defaultPct: 10 },
  { key: 'elektrika.wallMaterial.caramida', categorySlug: 'elektrika', group: 'Material perete', label: { ro: 'Cărămidă', ru: 'Кирпич' }, defaultPct: 20 },
  { key: 'elektrika.wallMaterial.beton', categorySlug: 'elektrika', group: 'Material perete', label: { ro: 'Beton armat', ru: 'Железобетон' }, defaultPct: 45 },
  { key: 'elektrika.cableSegment.4', categorySlug: 'elektrika', group: 'Secțiune cablu', label: { ro: 'Cablu 4 mm²', ru: 'Кабель 4 мм²' }, defaultPct: 40 },
  { key: 'elektrika.cableSegment.6', categorySlug: 'elektrika', group: 'Secțiune cablu', label: { ro: 'Cablu 6 mm²', ru: 'Кабель 6 мм²' }, defaultPct: 70 },
  { key: 'elektrika.deviceTier.standard', categorySlug: 'elektrika', group: 'Clasă aparataj', label: { ro: 'Aparataj standard', ru: 'Электрофурнитура стандарт' }, defaultPct: 50 },
  { key: 'elektrika.deviceTier.premium', categorySlug: 'elektrika', group: 'Clasă aparataj', label: { ro: 'Aparataj premium', ru: 'Электрофурнитура премиум' }, defaultPct: 150 },

  // ---- clima ----
  { key: 'clima.heightWork', categorySlug: 'clima', group: 'Înălțime', label: { ro: 'Lucrări la înălțime', ru: 'Работа на высоте' }, defaultPct: 25 },
];

const MODIFIER_BY_KEY: ReadonlyMap<string, PricingModifierDef> = new Map(
  PRICING_MODIFIERS.map((m) => [m.key, m]),
);

export type CompanyPricingModifiers = Record<string, number>;

export function isKnownPricingModifierKey(key: string): boolean {
  return MODIFIER_BY_KEY.has(key);
}

export function getPricingModifierDefaultPct(key: string): number {
  return MODIFIER_BY_KEY.get(key)?.defaultPct ?? 0;
}

export function parseCompanyPricingModifiers(raw: unknown): CompanyPricingModifiers {
  if (!raw || typeof raw !== 'object') return {};
  const out: CompanyPricingModifiers = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isKnownPricingModifierKey(key)) continue;
    const num = typeof value === 'number' ? value : Number(value);
    if (Number.isFinite(num)) out[key] = num;
  }
  return out;
}

export function resolvePricingModifierPct(
  key: string,
  overrides?: CompanyPricingModifiers | null,
): number {
  const override = overrides?.[key];
  if (typeof override === 'number' && Number.isFinite(override)) return override;
  return getPricingModifierDefaultPct(key);
}

export function resolvePricingModifierFactor(
  key: string,
  overrides?: CompanyPricingModifiers | null,
): number {
  return 1 + resolvePricingModifierPct(key, overrides) / 100;
}
