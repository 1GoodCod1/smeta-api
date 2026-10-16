import type {
  BlueprintCustomField,
  BlueprintPricingRule,
  EstimateBlueprintConfig,
} from '../estimate-blueprint-config.types';

type CostDefinition = {
  key: string;
  label: string;
  labelRu: string;
  description: string;
  descriptionRu: string;
  stageCode: string;
  moduleKey?: string;
  resourceType?: 'labor' | 'material' | 'equipment' | 'subcontract';
};

type ProfessionalExtension = {
  usesRoomPlan: boolean;
  summary: string;
  summaryRu: string;
  criticalFieldKeys: string[];
  costs: CostDefinition[];
};

const cost = (
  key: string,
  label: string,
  labelRu: string,
  description: string,
  descriptionRu: string,
  stageCode: string,
  moduleKey?: string,
  resourceType?: CostDefinition['resourceType'],
): CostDefinition => ({ key, label, labelRu, description, descriptionRu, stageCode, moduleKey, resourceType });

const EXTENSIONS: Record<string, ProfessionalExtension> = {
  santehnika: {
    usesRoomPlan: false,
    summary: 'Deviz pe trasee, puncte sanitare, echipamente si probe de presiune.',
    summaryRu: 'Смета по трассам, сантехническим точкам, оборудованию и опрессовке.',
    criticalFieldKeys: [],
    costs: [
      cost('sanitaryEquipmentCost', 'Obiecte sanitare - oferta furnizor', 'Сантехника по предложению поставщика', 'Obiecte sanitare si accesorii conform ofertei', 'Сантехника и комплектующие по предложению', 'costuri'),
      cost('valvesManifoldsCost', 'Robineti, colectoare si armaturi', 'Краны, коллекторы и арматура', 'Robineti, colectoare si armaturi speciale', 'Краны, коллекторы и специальная арматура', 'costuri'),
      cost('plumbingLogisticsCost', 'Transport si evacuare', 'Транспорт и вывоз', 'Transport materiale si evacuare deseuri', 'Доставка материалов и вывоз отходов', 'costuri'),
    ],
  },
  elektrika: {
    usesRoomPlan: false,
    summary: 'Deviz pe circuite, aparataj, tablou, protectii si verificari electrice.',
    summaryRu: 'Смета по линиям, электроустановочным изделиям, щиту, защите и проверкам.',
    criticalFieldKeys: [],
    costs: [
      cost('protectionEquipmentCost', 'Protecții speciale - oferta furnizor', 'Дополнительная защита по предложению', 'SPD, RCBO și protecții speciale neincluse în modulele tabloului', 'УЗИП, дифавтоматы и специальная защита, не включённые в модули щита', 'costuri'),
      cost('lightingEquipmentCost', 'Corpuri de iluminat - oferta', 'Светильники по предложению', 'Corpuri de iluminat neincluse în consumabilele punctelor', 'Светильники, не входящие в расходные материалы точек', 'costuri'),
      cost('electricalLogisticsCost', 'Transport si consumabile speciale', 'Транспорт и специальные расходники', 'Transport materiale si consumabile electrice speciale', 'Транспорт и специальные электротехнические расходники', 'costuri'),
    ],
  },
  clima: {
    usesRoomPlan: false,
    summary: 'Deviz de montaj HVAC cu echipamente, trasee, drenaj si punere in functiune.',
    summaryRu: 'Смета HVAC с оборудованием, трассами, дренажом и пусконаладкой.',
    criticalFieldKeys: [],
    costs: [
      cost('climateEquipmentCost', 'Echipamente HVAC - oferta furnizor', 'HVAC-оборудование по предложению', 'Unitati interioare si exterioare conform ofertei', 'Внутренние и наружные блоки по предложению', 'montaj', 'indoor_outdoor_units'),
      cost('climateConsumablesCost', 'Agent frigorific si consumabile speciale', 'Дополнительный хладагент и специальные расходники', 'Agent frigorific si consumabile speciale neincluse in pretul traseului', 'Хладагент и специальные расходники, не включённые в цену трассы', 'traseu', 'route'),
      cost('liftingEquipmentCost', 'Nacela / echipament de ridicare', 'Подъёмник / высотное оборудование', 'Inchiriere echipament pentru lucrari la inaltime', 'Аренда оборудования для высотных работ', 'inaltime', 'height_work'),
    ],
  },
  'lucrari-finisaj': {
    usesRoomPlan: false,
    summary: 'Deviz pe suprafete, straturi, finisaje, pierderi si logistica de santier.',
    summaryRu: 'Смета по площадям, слоям, покрытиям, отходам и логистике объекта.',
    criticalFieldKeys: [],
    costs: [
      cost('finishMaterialsQuoteCost', 'Materiale speciale - oferta furnizor', 'Специальные материалы по предложению', 'Materiale alese care nu sunt incluse in preturile unitare', 'Выбранные материалы, не включённые в цены за единицу', 'costuri'),
      cost('debrisDisposalCost', 'Containere si evacuare moloz', 'Контейнеры и вывоз мусора', 'Colectare, incarcare si evacuare deseuri', 'Сбор, погрузка и вывоз строительных отходов', 'costuri', 'demolition'),
      cost('finishingDeliveryCost', 'Livrare si manipulare materiale', 'Доставка и подъём материалов', 'Livrare, descarcare si manipulare materiale', 'Доставка, разгрузка и подъём материалов', 'costuri'),
    ],
  },
  acoperis: {
    usesRoomPlan: false,
    summary: 'Deviz de acoperis pe geometrie, straturi, accesorii, siguranta si logistica.',
    summaryRu: 'Смета кровли по геометрии, слоям, доборным элементам, безопасности и логистике.',
    criticalFieldKeys: [],
    costs: [
      cost('roofFastenersCost', 'Elemente de fixare si etansare', 'Крепёж и герметизация', 'Suruburi, benzi, etansanti si elemente auxiliare', 'Саморезы, ленты, герметики и вспомогательные элементы', 'invelitoare'),
      cost('roofCraneTransportCost', 'Macara, transport si ridicare', 'Кран, доставка и подъём', 'Transport, macara si ridicarea materialelor', 'Доставка, кран и подъём материалов', 'schela'),
      cost('roofEquipmentRentalCost', 'Inchiriere utilaje speciale', 'Аренда специального оборудования', 'Inchiriere lift, masina de debitat sau alte utilaje care nu sunt incluse in manopera', 'Аренда подъёмника, резочного станка и другого оборудования, не включённого в работу', 'schela'),
    ],
  },
  fatade: {
    usesRoomPlan: false,
    summary: 'Deviz de fatada cu sistem termoizolant, goluri, schela si detalii.',
    summaryRu: 'Смета фасада с системой утепления, проёмами, лесами и узлами.',
    criticalFieldKeys: ['facadeArea'],
    costs: [
      cost('facadeSystemQuoteCost', 'Materiale speciale - oferta furnizor', 'Специальные фасадные материалы по предложению', 'Materiale speciale care nu sunt incluse in preturile unitare', 'Специальные материалы, не включённые в цены за единицу', 'izolatie', 'insulation', 'material'),
      cost('scaffoldingTransportCost', 'Chirie, transport si protectii schela', 'Аренда, доставка и защита для лесов', 'Costul real al chiriei, transportului, plaselor si protectiilor pietonale', 'Фактическая стоимость аренды, доставки, сеток и защиты пешеходов', 'schela_montaj', 'scaffolding', 'equipment'),
      cost('facadeDisposalCost', 'Evacuare deseuri de fatada', 'Вывоз фасадных отходов', 'Incarcare si evacuare tencuiala si ambalaje conform ofertei reale', 'Погрузка и вывоз штукатурки и упаковки по фактическому предложению', 'demolare_tencuiala', 'facade_demolition', 'subcontract'),
    ],
  },
  'okna-dveri': {
    usesRoomPlan: false,
    summary: 'Deviz pe goluri, tamplarie, montaj, etansare, glafuri si reglaj.',
    summaryRu: 'Смета по проёмам, изделиям, монтажу, герметизации, откосам и регулировке.',
    criticalFieldKeys: [],
    costs: [
      cost('windowSupplyCost', 'Ferestre - oferta producator', 'Окна по предложению производителя', 'Ferestre, sticla si feronerie conform specificatiei', 'Окна, стеклопакеты и фурнитура по спецификации', 'montaj_ferestre', 'windows'),
      cost('doorSupplyCost', 'Usi - oferta producator', 'Двери по предложению производителя', 'Usi exterioare si culisante conform specificatiei', 'Входные и раздвижные двери по спецификации', 'montaj_usi', 'doors'),
      cost('joineryTransportCost', 'Transport si manipulare tamplarie', 'Доставка и подъём изделий', 'Transport, descarcare si ridicare tamplarie', 'Доставка, разгрузка и подъём окон и дверей', 'logistica', 'logistics'),
    ],
  },
  'it-hardware': {
    usesRoomPlan: false,
    summary: 'Deviz IT pe echipamente, componente, montaj, service, software si costuri reale.',
    summaryRu: 'IT-смета по оборудованию, комплектующим, сборке, сервису, программному обеспечению и фактическим затратам.',
    criticalFieldKeys: [],
    costs: [
      cost('replacementPartsCost', 'Piese pentru reparatie - cost real', 'Запчасти для ремонта — фактическая стоимость', 'Piese confirmate dupa diagnostic, neincluse in lista componentelor noi', 'Запчасти после диагностики, не включённые в список новых комплектующих', 'reparatie', 'repair'),
      cost('softwareLicensesCost', 'Licente software - cost real', 'Лицензии программного обеспечения — фактическая стоимость', 'Licente aprobate pentru sistemul de operare si aplicatii', 'Согласованные лицензии операционной системы и приложений', 'software', 'software'),
      cost('itEquipmentLogisticsCost', 'Livrare si manipulare - cost real', 'Доставка и обработка — фактическая стоимость', 'Curier, transport si manipularea echipamentelor', 'Курьер, доставка и обработка оборудования', 'logistica', 'logistics'),
    ],
  },
  'it-web': {
    usesRoomPlan: false,
    summary: 'Deviz pentru site-uri si software pe ecrane, functii, integrari, ore si costuri reale.',
    summaryRu: 'Смета сайтов и ПО по экранам, функциям, интеграциям, часам и фактическим затратам.',
    criticalFieldKeys: [],
    costs: [
      cost('thirdPartyLicensesCost', 'Licente si servicii terte - cost real', 'Сторонние лицензии и сервисы — фактическая стоимость', 'Plugin-uri, API-uri, fonturi si servicii externe aprobate', 'Согласованные плагины, API, шрифты и внешние сервисы', 'integrari', 'integrations'),
      cost('hostingSetupCost', 'Hosting si domeniu - cost real', 'Хостинг и домен — фактическая стоимость', 'Hosting, domeniu, certificate si servicii de infrastructura', 'Хостинг, домен, сертификаты и инфраструктурные сервисы', 'publicare', 'deployment'),
      cost('contentProductionCost', 'Texte, foto si traduceri - cost real', 'Тексты, фото и переводы — фактическая стоимость', 'Productia de continut neincluse in manopera de incarcare', 'Создание контента, не включённое в работы по загрузке', 'continut', 'content'),
    ],
  },
  'panouri-solare': {
    usesRoomPlan: false,
    summary: 'Deviz fotovoltaic pe cantitati masurate, echipamente ofertate, protectii, testare si racordare.',
    summaryRu: 'Профессиональная смета солнечной электростанции по замерам, предложениям поставщиков, защите, испытаниям и подключению.',
    criticalFieldKeys: [],
    costs: [
      cost('solarPanelSupplyCost', 'Panouri fotovoltaice - oferta furnizor', 'Солнечные панели — предложение поставщика', 'Costul real al panourilor din oferta aprobata', 'Фактическая стоимость панелей по согласованному предложению', 'panouri', 'panels'),
      cost('inverterSupplyCost', 'Invertoare - oferta furnizor', 'Инверторы — предложение поставщика', 'Costul real al invertoarelor si modulelor de comunicatie', 'Фактическая стоимость инверторов и коммуникационных модулей', 'invertoare', 'inverters'),
      cost('batterySupplyCost', 'Acumulatori - oferta furnizor', 'Аккумуляторы — предложение поставщика', 'Costul real al modulelor de stocare si accesoriilor', 'Фактическая стоимость аккумуляторных модулей и комплектующих', 'acumulatori', 'batteries'),
    ],
  },
  constructii: {
    usesRoomPlan: false,
    summary: 'Deviz profesional de constructii pe cantitati din proiect, resurse, utilaje, incercari si costuri reale.',
    summaryRu: 'Профессиональная строительная смета по проектным объёмам, ресурсам, технике, испытаниям и фактическим затратам.',
    criticalFieldKeys: [],
    costs: [
      cost('constructionEquipmentCost', 'Utilaje speciale - oferta furnizor', 'Специальная техника — предложение поставщика', 'Costuri reale pentru utilaje care nu sunt incluse in tarifele pe ora', 'Фактическая стоимость техники, не включённой в почасовые ставки', 'utilaje', 'equipment'),
      cost('siteLogisticsCost', 'Organizare si logistica santier - cost real', 'Организация и логистика площадки — фактическая стоимость', 'Containere, energie temporara, paza si alte costuri generale ofertate', 'Бытовки, временное снабжение, охрана и другие согласованные общеплощадочные расходы', 'organizare_santier', 'site_setup'),
      cost('specialistSubcontractCost', 'Laborator si specialisti - oferta', 'Лаборатория и специалисты — предложение', 'Laborator autorizat, topografie si verificari de specialitate neincluse in tarife', 'Аккредитованная лаборатория, геодезия и специальные проверки, не включённые в ставки', 'control_calitate', 'quality_control'),
    ],
  },
  pavaj: {
    usesRoomPlan: false,
    summary: 'Deviz profesional de pavaj pe cantitati masurate, straturi, borduri, drenaj si oferte reale.',
    summaryRu: 'Профессиональная смета укладки брусчатки по измеренным объёмам, слоям, бордюрам, водоотводу и фактическим предложениям.',
    criticalFieldKeys: [],
    costs: [
      cost('pavingMaterialQuoteCost', 'Pavaj si accesorii - oferta reala', 'Брусчатка и комплектующие — фактическое предложение', 'Costul real al pavajului si accesoriilor care nu sunt incluse in preturile unitare', 'Фактическая стоимость брусчатки и комплектующих, не включённых в цены за единицу', 'montaj', 'paving'),
      cost('pavingHaulageCost', 'Transport agregate si evacuare - cost real', 'Доставка инертных материалов и вывоз — фактическая стоимость', 'Transportul real al agregatelor si evacuarea pamantului care nu sunt incluse in tarife', 'Фактическая доставка инертных материалов и вывоз грунта, не включённые в ставки', 'sapaturi', 'excavation'),
      cost('compactionEquipmentCost', 'Utilaje de compactare si taiere - cost real', 'Оборудование для уплотнения и резки — фактическая стоимость', 'Chiria reala a placii compactoare, cilindrului si masinii de taiat', 'Фактическая аренда виброплиты, катка и оборудования для резки', 'compactare', 'compaction'),
    ],
  },
};

const PROFESSIONAL_HELP = 'Introduceti valoarea fara TVA din oferta reala. Lasati 0 daca nu este inclusa.';
const PROFESSIONAL_HELP_RU = 'Укажите стоимость без НДС из реального предложения. Оставьте 0, если позиция не включена.';
const PROFESSIONAL_SECTION = 'Oferte si costuri reale';
const PROFESSIONAL_SECTION_RU = 'Предложения и фактические затраты';

export const PROFESSIONAL_BLUEPRINT_RU: Record<string, string> = Object.fromEntries([
  [PROFESSIONAL_HELP, PROFESSIONAL_HELP_RU],
  [PROFESSIONAL_SECTION, PROFESSIONAL_SECTION_RU],
  ...Object.values(EXTENSIONS).flatMap((extension) => extension.costs.flatMap((item) => [
    [item.label, item.labelRu],
    [item.description, item.descriptionRu],
  ])),
]);

function buildCostField(item: CostDefinition): BlueprintCustomField {
  return {
    key: item.key,
    label: item.label,
    labelRu: item.labelRu,
    type: 'number',
    unit: 'MDL',
    required: false,
    defaultValue: 0,
    validation: { min: 0, max: 100_000_000 },
    helpText: PROFESSIONAL_HELP,
    helpTextRu: PROFESSIONAL_HELP_RU,
    section: PROFESSIONAL_SECTION,
    sectionRu: PROFESSIONAL_SECTION_RU,
    professional: true,
  };
}

function buildCostRule(item: CostDefinition): BlueprintPricingRule {
  return {
    stageCode: item.stageCode,
    description: item.description,
    descriptionRu: item.descriptionRu,
    unit: 'MDL',
    qtyKey: item.key,
    unitPrice: 1,
    kind: 'material',
    resourceType: item.resourceType,
    moduleKey: item.moduleKey,
    enabledWhen: { anyQtyKeys: [item.key] },
  };
}

export function withProfessionalExtension(
  slug: string,
  config: EstimateBlueprintConfig,
): EstimateBlueprintConfig {
  const extension = EXTENSIONS[slug];
  if (!extension) return config;

  return {
    ...config,
    customFields: [...(config.customFields ?? []), ...extension.costs.map(buildCostField)],
    pricingRules: [...config.pricingRules, ...extension.costs.map(buildCostRule)],
    professionalProfile: {
      usesRoomPlan: extension.usesRoomPlan,
      summary: extension.summary,
      summaryRu: extension.summaryRu,
      criticalFieldKeys: extension.criticalFieldKeys,
      supplierCostKeys: extension.costs.map((item) => item.key),
    },
  };
}
