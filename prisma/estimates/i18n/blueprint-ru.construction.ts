import { constructiiBlueprint } from '../estimate-blueprints/categories/constructii.blueprint';

const FIELD_LABELS: Record<string, string> = {
  siteSurveyHours: 'Часы обследования и проверки площадки',
  settingOutHours: 'Часы разбивки осей и высотных отметок',
  structuralDesignHours: 'Часы проектирования и координации конструкций',
  technicalDocumentationSetCount: 'Комплекты технической документации',
  siteSetupHours: 'Часы мобилизации и организации площадки',
  temporaryFenceLengthM: 'Длина временного ограждения',
  temporaryUtilityPointCount: 'Точки временного снабжения',
  concreteDemolitionM3: 'Объём демонтажа бетона',
  masonryDemolitionM3: 'Объём демонтажа кладки',
  demolitionWasteM3: 'Объём отходов демонтажа',
  siteClearanceAreaM2: 'Площадь расчистки территории',
  topsoilStripM3: 'Объём снятия растительного слоя',
  vegetationWasteM3: 'Объём вывоза растительных отходов',
  mechanicalExcavationM3: 'Объём механизированной разработки грунта',
  manualExcavationM3: 'Объём ручной разработки грунта',
  soilHaulageM3: 'Объём перевозимого грунта',
  backfillM3: 'Объём контролируемой обратной засыпки',
  compactionM3: 'Объём уплотнения',
  geotextileAreaM2: 'Площадь геотекстиля',
  aggregateSubbaseM3: 'Объём щебёночного основания',
  blindingConcreteM3: 'Объём бетонной подготовки',
  foundationFormworkAreaM2: 'Площадь опалубки фундаментов',
  foundationConcreteM3: 'Объём бетона фундаментов',
  foundationRebarKg: 'Масса арматуры фундаментов',
  foundationAnchorCount: 'Анкеры и закладные крепления фундаментов',
  pileLengthM: 'Общая длина свай',
  pileCount: 'Количество свай',
  pileHeadCount: 'Оголовки свай для обработки',
  basementWallFormworkM2: 'Площадь опалубки стен подвала',
  basementWallConcreteM3: 'Объём бетона стен подвала',
  basementWallRebarKg: 'Масса арматуры стен подвала',
  horizontalWaterproofingM2: 'Площадь горизонтальной гидроизоляции',
  verticalWaterproofingM2: 'Площадь вертикальной гидроизоляции',
  protectionMembraneM2: 'Площадь защитной мембраны',
  perimeterDrainLengthM: 'Длина периметрального дренажа',
  drainageAggregateM3: 'Объём фильтрующего заполнителя',
  inspectionChamberCount: 'Смотровые колодцы дренажа',
  groundFloorInsulationM2: 'Площадь теплоизоляции под плитой',
  vaporBarrierAreaM2: 'Площадь пароизоляции',
  groundFloorConcreteM3: 'Объём бетона плиты по грунту',
  groundFloorRebarKg: 'Масса арматуры плиты по грунту',
  frameFormworkM2: 'Площадь опалубки железобетонного каркаса',
  frameConcreteM3: 'Объём бетона каркаса',
  frameRebarKg: 'Масса арматуры каркаса',
  structuralEmbeddedPartCount: 'Конструктивные закладные детали',
  slabFormworkM2: 'Площадь опалубки перекрытий',
  slabConcreteM3: 'Объём бетона перекрытий',
  slabRebarKg: 'Масса арматуры перекрытий',
  precastSlabAreaM2: 'Площадь сборных плит',
  precastBeamCount: 'Сборные балки',
  precastColumnCount: 'Сборные колонны',
  precastJointCount: 'Стыки сборных элементов',
  exteriorMasonryM3: 'Объём наружной кладки',
  interiorMasonryM3: 'Объём внутренней кладки',
  lintelLengthM: 'Общая длина перемычек',
  masonryReinforcementKg: 'Масса армирования кладки',
  stairFormworkM2: 'Площадь опалубки лестниц',
  stairConcreteM3: 'Объём бетона лестниц',
  stairRebarKg: 'Масса арматуры лестниц',
  precastStairFlightCount: 'Сборные лестничные марши',
  retainingWallFormworkM2: 'Площадь опалубки подпорных стен',
  retainingWallConcreteM3: 'Объём бетона подпорных стен',
  retainingWallRebarKg: 'Масса арматуры подпорных стен',
  weepHoleCount: 'Дренажные отверстия / трубки',
  roofStructuralTimberM3: 'Объём древесины несущей конструкции крыши',
  roofStructuralSteelKg: 'Масса стали несущей конструкции крыши',
  roofDeckAreaM2: 'Площадь настила / основания крыши',
  siteWaterPipeLengthM: 'Длина наружного водопровода на участке',
  siteSewerPipeLengthM: 'Длина наружной канализации на участке',
  electricalDuctLengthM: 'Длина наружной электротехнической трубы',
  utilityChamberCount: 'Колодцы наружных сетей',
  concreteTestCount: 'Пробы / испытания бетона',
  compactionTestCount: 'Испытания уплотнения',
  weldTestCount: 'Проверки сварных соединений',
  asBuiltSurveyHours: 'Часы исполнительной геодезической съёмки',
  excavatorHours: 'Часы работы экскаватора',
  concretePumpHours: 'Часы работы бетононасоса',
  craneHours: 'Часы работы крана',
  liftingEquipmentHours: 'Часы работы подъёмника / платформы',
  materialDeliveryTripCount: 'Рейсы доставки материалов',
  constructionWasteM3: 'Объём строительных отходов',
  materialHandlingHours: 'Часы погрузки и перемещения материалов',
  punchListHours: 'Часы устранения замечаний',
  asBuiltDocumentationSetCount: 'Комплекты исполнительной документации',
  handoverHours: 'Часы приёмки и передачи объекта',
};

const MODULE_LABELS: Record<string, string> = {
  engineering: 'Обследование, разбивка и проектирование',
  site_setup: 'Организация строительной площадки',
  demolition: 'Демонтаж и разборка',
  site_clearance: 'Расчистка территории и снятие растительного слоя',
  excavation: 'Разработка грунта, обратная засыпка и уплотнение',
  subbase: 'Основания и бетонная подготовка',
  foundations: 'Фундаменты мелкого заложения',
  piles: 'Сваи и обработка оголовков',
  basement: 'Несущие стены подвала',
  waterproofing: 'Подземная гидроизоляция',
  drainage: 'Периметральный дренаж',
  ground_floor: 'Конструктивная плита по грунту',
  concrete_frame: 'Железобетонный каркас',
  slabs: 'Монолитные перекрытия',
  precast: 'Сборные железобетонные элементы',
  masonry: 'Наружная и внутренняя кладка',
  stairs: 'Несущие лестницы',
  retaining_walls: 'Подпорные стены',
  roof_structure: 'Несущая конструкция крыши',
  rough_utilities: 'Наружные сети на участке',
  quality_control: 'Испытания и контроль качества',
  equipment: 'Техника и механизмы',
  logistics: 'Транспорт, перемещение и отходы',
  handover: 'Устранение замечаний, документация и сдача',
};

const MODULE_HELP: Record<string, string> = {
  engineering: 'Полевое обследование, разбивка осей, координация конструкций и документация вводятся отдельно по фактическим трудозатратам.',
  site_setup: 'Мобилизация, временное ограждение и временное снабжение измеряются явно; общеплощадочные расходы берутся из фактического предложения.',
  demolition: 'Бетон, кладка и образовавшиеся отходы учитываются раздельными объёмами по результатам обследования.',
  site_clearance: 'Площадь расчистки, растительный слой и вывоз растительных отходов не вычисляются из площади здания.',
  excavation: 'Механизированная и ручная разработка, вывоз, обратная засыпка и уплотнение используют отдельные объёмы ведомости работ.',
  subbase: 'Геотекстиль, щебёночное основание и бетонная подготовка вводятся по разрезам и отметкам проекта.',
  foundations: 'Опалубка, бетон, арматура и анкеры берутся отдельно из конструктивного проекта без нормативов по умолчанию.',
  piles: 'Общая длина, количество позиций и оголовки свай вводятся из геотехнического и конструктивного проекта.',
  basement: 'Стены подвала имеют собственные объёмы опалубки, бетона и арматуры и не смешиваются с надземным каркасом.',
  waterproofing: 'Горизонтальная и вертикальная гидроизоляция, а также защитная мембрана измеряются отдельно с проектными нахлёстами.',
  drainage: 'Дренажная труба, фильтрующий заполнитель и колодцы вводятся отдельными количествами из проекта дренажа.',
  ground_floor: 'Теплоизоляция, пароизоляция, бетон и арматура плиты по грунту измеряются независимо.',
  concrete_frame: 'Колонны, балки и стены жёсткости оцениваются по площади опалубки, объёму бетона и массе арматуры из проекта.',
  slabs: 'Опалубка, бетон и арматура перекрытий вводятся непосредственно из ведомостей объёмов.',
  precast: 'Сборные плиты, балки, колонны и их стыки считаются отдельно по монтажной схеме.',
  masonry: 'Наружная кладка, перегородки, перемычки и армирование швов имеют независимые объёмы.',
  stairs: 'Монолитные лестницы и сборные марши рассчитываются отдельно без вывода количества из числа этажей.',
  retaining_walls: 'Подпорные стены отделены от фундамента здания и явно включают опалубку, бетон, арматуру и дренажные отверстия.',
  roof_structure: 'Раздел включает только несущую конструкцию и настил; кровельное покрытие и аксессуары считаются в категории крыши.',
  rough_utilities: 'Считаются только наружные трассы на участке; внутренние инженерные системы рассчитываются в профильных категориях.',
  quality_control: 'Пробы бетона, испытания уплотнения, контроль сварки и исполнительная съёмка являются отдельными измеряемыми позициями.',
  equipment: 'Часы экскаватора, насоса, крана и подъёмника вводятся отдельно; общие предложения, не включённые в ставки, указываются фактической стоимостью.',
  logistics: 'Рейсы снабжения, отходы и часы перемещения вводятся только тогда, когда не включены в другие позиции.',
  handover: 'Устранение замечаний, исполнительная документация и сдача оцениваются отдельно без пакета по умолчанию.',
};

const SECTION_LABELS: Record<string, string> = {
  'Proiectare și pregătire': 'Проектирование и подготовка',
  'Organizare șantier': 'Организация площадки',
  'Pregătirea terenului': 'Подготовка территории',
  Demolări: 'Демонтаж',
  Terasamente: 'Земляные работы',
  'Straturi de bază': 'Основания',
  Fundații: 'Фундаменты',
  Piloți: 'Сваи',
  Subsol: 'Подвал',
  Hidroizolații: 'Гидроизоляция',
  Drenaj: 'Дренаж',
  'Placă pe sol': 'Плита по грунту',
  'Cadru beton armat': 'Железобетонный каркас',
  Planșee: 'Перекрытия',
  Prefabricate: 'Сборные элементы',
  Zidărie: 'Кладка',
  Scări: 'Лестницы',
  'Ziduri de sprijin': 'Подпорные стены',
  'Structură acoperiș': 'Конструкция крыши',
  'Rețele exterioare': 'Наружные сети',
  'Control calitate': 'Контроль качества',
  Utilaje: 'Техника',
  Logistică: 'Логистика',
  Predare: 'Сдача',
  'Infrastructură': 'Подземная часть',
  'Suprastructură': 'Надземная часть',
  'Închideri și compartimentări': 'Ограждения и перегородки',
  'Structuri speciale': 'Специальные конструкции',
  'Rețele și lucrări exterioare': 'Наружные сети и работы',
  'Control și finalizare': 'Контроль и завершение',
  'Resurse și logistică': 'Ресурсы и логистика',
};

const SITE_LABELS: Record<string, string> = {
  house: 'Частный дом',
  multi_residential: 'Многоквартирное жилое здание',
  commercial: 'Коммерческое здание',
  industrial: 'Промышленное здание / склад',
  civil_works: 'Инженерное сооружение',
};

const entries: Array<[string, string]> = [];

for (const item of constructiiBlueprint.siteTypes) {
  entries.push([item.label, SITE_LABELS[item.value] ?? item.label]);
}

for (const module of constructiiBlueprint.workModules ?? []) {
  const label = MODULE_LABELS[module.key] ?? module.label;
  entries.push([module.label, label]);
  if (module.helpText) entries.push([module.helpText, MODULE_HELP[module.key] ?? `Введите фактические объёмы раздела «${label}».`]);
  if (module.section) entries.push([module.section, SECTION_LABELS[module.section] ?? module.section]);
}

for (const field of constructiiBlueprint.customFields ?? []) {
  entries.push([field.label, FIELD_LABELS[field.key] ?? field.label]);
  if (field.helpText) entries.push([field.helpText, field.helpTextRu ?? field.helpText]);
  if (field.section) entries.push([field.section, SECTION_LABELS[field.section] ?? field.section]);
}

for (const stage of constructiiBlueprint.defaultStages) {
  const moduleKey = stage.moduleKey ?? '';
  entries.push([stage.name, MODULE_LABELS[moduleKey] ?? stage.name]);
}

for (const item of constructiiBlueprint.pricingRules) {
  const quantity = FIELD_LABELS[item.qtyKey] ?? item.qtyKey;
  const suffix = item.kind === 'material' ? 'материалы / оборудование' : 'работы / услуги';
  entries.push([item.description, `${quantity} — ${suffix}`]);
}

export const BLUEPRINT_RU_CONSTRUCTION: Record<string, string> = Object.fromEntries(entries);
