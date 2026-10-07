export const CATEGORY_META = {
  santehnika: { ro: 'Instalații sanitare', ru: 'Сантехника', image: 'santehnika.webp' },
  elektrika: { ro: 'Electricitate', ru: 'Электрика', image: 'elektrika.webp' },
  clima: { ro: 'Climatizare', ru: 'Климат', image: 'clima.webp' },
  'lucrari-finisaj': { ro: 'Finisaje', ru: 'Отделочные работы', image: 'lucrari-finisaj.webp' },
  acoperis: { ro: 'Acoperiș', ru: 'Скатная кровля', image: 'acoperis.webp' },
  fatade: { ro: 'Fațade', ru: 'Фасады', image: 'fatade.webp' },
  'okna-dveri': { ro: 'Ferestre și uși', ru: 'Окна и двери', image: 'okna-dveri.webp' },
  'it-hardware': { ro: 'Echipamente IT', ru: 'IT-оборудование', image: 'it-hardware.webp' },
  'it-web': { ro: 'Web și software', ru: 'Сайты и ПО', image: 'it-web.webp' },
  'panouri-solare': { ro: 'Panouri solare', ru: 'Солнечные панели', image: 'panouri-solare.webp' },
  constructii: { ro: 'Construcții', ru: 'Строительство', image: 'constructii.webp' },
  pavaj: { ro: 'Pavaj', ru: 'Укладка брусчатки', image: 'pavaj.webp' },
} as const;

export type CategorySlug = keyof typeof CATEGORY_META;
