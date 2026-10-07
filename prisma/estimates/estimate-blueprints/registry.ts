import type { EstimateBlueprintConfig } from '../estimate-blueprint-config.types';
import { validateBlueprintUnits } from './base';
import { acoperisBlueprint } from './categories/acoperis.blueprint';
import { climaBlueprint } from './categories/clima.blueprint';
import { constructiiBlueprint } from './categories/constructii.blueprint';
import { elektrikaBlueprint } from './categories/elektrika.blueprint';
import { fatadeBlueprint } from './categories/fatade.blueprint';
import { itHardwareBlueprint } from './categories/it-hardware.blueprint';
import { itWebBlueprint } from './categories/it-web.blueprint';
import { lucrariFinisajBlueprint } from './categories/lucrari-finisaj.blueprint';
import { oknaDveriBlueprint } from './categories/okna-dveri.blueprint';
import { panouriSolareBlueprint } from './categories/panouri-solare.blueprint';
import { pavajBlueprint } from './categories/pavaj.blueprint';
import { santehnikaBlueprint } from './categories/santehnika.blueprint';
import { withProfessionalExtension } from './professional-extensions';

export const CATEGORY_BLUEPRINTS = {
  santehnika: withProfessionalExtension('santehnika', santehnikaBlueprint),
  elektrika: withProfessionalExtension('elektrika', elektrikaBlueprint),
  clima: withProfessionalExtension('clima', climaBlueprint),
  'lucrari-finisaj': withProfessionalExtension('lucrari-finisaj', lucrariFinisajBlueprint),
  acoperis: withProfessionalExtension('acoperis', acoperisBlueprint),
  fatade: withProfessionalExtension('fatade', fatadeBlueprint),
  'okna-dveri': withProfessionalExtension('okna-dveri', oknaDveriBlueprint),
  'it-hardware': withProfessionalExtension('it-hardware', itHardwareBlueprint),
  'it-web': withProfessionalExtension('it-web', itWebBlueprint),
  'panouri-solare': withProfessionalExtension('panouri-solare', panouriSolareBlueprint),
  constructii: withProfessionalExtension('constructii', constructiiBlueprint),
  pavaj: withProfessionalExtension('pavaj', pavajBlueprint),
} satisfies Record<string, EstimateBlueprintConfig>;

for (const [slug, config] of Object.entries(CATEGORY_BLUEPRINTS)) {
  validateBlueprintUnits(slug, config);
}

export {
  acoperisBlueprint,
  climaBlueprint,
  constructiiBlueprint,
  elektrikaBlueprint,
  fatadeBlueprint,
  itHardwareBlueprint,
  itWebBlueprint,
  lucrariFinisajBlueprint,
  oknaDveriBlueprint,
  panouriSolareBlueprint,
  pavajBlueprint,
  santehnikaBlueprint,
};
